"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AdView } from "@/lib/ads";
import { RemoveAdButton } from "./ads/remove-ad-button";

const IMAGE_SECONDS = 6;
const MAX_VIDEO_SECONDS = 30;

/** Sponsored slideshow: images and videos, auto-advancing, with arrows, dots and swipe. */
export function AdCarousel({ ads, canManage = false }: { ads: AdView[]; canManage?: boolean }) {
  const [rawIndex, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const touchX = useRef<number | null>(null);
  const count = ads.length;
  // Wraps safely when an ad is removed and the list gets shorter.
  const index = count ? rawIndex % count : 0;

  const go = useCallback((next: number) => setIndex(((next % count) + count) % count), [count]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Play only the visible video; pause the rest.
  useEffect(() => {
    videoRefs.current.forEach((v, i) => {
      if (!v) return;
      if (i === index && !paused) {
        v.currentTime = 0;
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    });
  }, [index, paused]);

  // Advance automatically: images after a few seconds, videos when they end (capped).
  useEffect(() => {
    if (count < 2 || paused || reducedMotion) return;
    const isVideo = ads[index]?.mediaType === "video";
    const t = setTimeout(() => go(index + 1), (isVideo ? MAX_VIDEO_SECONDS : IMAGE_SECONDS) * 1000);
    return () => clearTimeout(t);
  }, [index, paused, reducedMotion, count, ads, go]);

  if (!count) return null;
  const current = ads[index];

  return (
    <div
      className="group relative"
      role="region"
      aria-roledescription="carousel"
      aria-label="Sponsored ads"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(index - 1);
        if (e.key === "ArrowRight") go(index + 1);
      }}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        touchX.current = null;
      }}
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-stone-200 dark:bg-stone-800">
        {ads.map((ad, i) => {
          const media =
            ad.mediaType === "video" ? (
              <video
                ref={(el) => {
                  videoRefs.current[i] = el;
                }}
                src={ad.mediaUrl}
                className="h-full w-full object-cover"
                muted
                playsInline
                preload={i === index ? "auto" : "metadata"}
                onEnded={() => !paused && count > 1 && go(index + 1)}
              />
            ) : (
              <Image
                src={ad.mediaUrl}
                alt={ad.title}
                fill
                sizes="(min-width: 1024px) 20rem, 100vw"
                className="object-cover"
                priority={i === 0}
              />
            );
          return (
            <div
              key={ad.id}
              aria-hidden={i !== index}
              className={`absolute inset-0 transition-opacity duration-700 ${i === index ? "opacity-100" : "pointer-events-none opacity-0"}`}
            >
              {ad.linkUrl ? (
                <a
                  href={ad.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  tabIndex={i === index ? 0 : -1}
                  className="block h-full w-full"
                >
                  {media}
                </a>
              ) : (
                media
              )}
            </div>
          );
        })}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-4 pb-4 pt-20">
          <p
            className="line-clamp-3 font-serif text-2xl font-semibold leading-tight text-white drop-shadow-md"
            aria-live="polite"
          >
            {current.title}
            {current.linkUrl && <span aria-hidden className="ml-1.5 text-base opacity-80">↗</span>}
          </p>
        </div>

        {canManage && (
          <RemoveAdButton
            id={current.id}
            title={current.title}
            className="absolute right-2 top-2 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white backdrop-blur hover:bg-red-700 disabled:opacity-60"
          />
        )}

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label="Previous ad"
              className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-lg text-stone-900 shadow transition hover:bg-white sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label="Next ad"
              className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-lg text-stone-900 shadow transition hover:bg-white sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              ›
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="mt-2 flex items-center justify-center gap-1.5" role="group" aria-label="Choose ad">
          {ads.map((ad, i) => (
            <button
              key={ad.id}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show ad ${i + 1} of ${count}: ${ad.title}`}
              aria-current={i === index}
              className="flex h-6 items-center px-0.5"
            >
              <span
                className={`block h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-caramel-600 dark:bg-caramel-400" : "w-1.5 bg-stone-400/70"}`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
