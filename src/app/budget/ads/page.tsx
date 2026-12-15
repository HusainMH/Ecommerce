import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/lib/db";
import { adsAdminEnabled } from "@/lib/ads";
import { moveAd, toggleAd } from "./actions";
import { AdUploader } from "./ad-uploader";
import { RemoveAdButton } from "./remove-ad-button";

export const metadata: Metadata = { title: "Manage ads · Budget Tracker" };

const card =
  "rounded-2xl border border-stone-200 bg-white/85 p-5 shadow-sm backdrop-blur dark:border-stone-800 dark:bg-stone-900/75";

async function AdList() {
  const ads = await db.ad.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  if (!ads.length) return <p className="text-sm text-stone-500">No ads yet. Upload your first one above.</p>;

  const btn = "rounded-md px-2 py-1 text-xs text-stone-600 hover:bg-stone-500/10 disabled:opacity-30 dark:text-stone-400";
  return (
    <ul className="divide-y divide-stone-200 dark:divide-stone-800">
      {ads.map((ad, i) => (
        <li key={ad.id} className="flex items-center gap-4 py-3">
          <div className="h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-stone-200 dark:bg-stone-800">
            {ad.mediaType === "video" ? (
              <video src={ad.mediaUrl} className="h-full w-full object-cover" muted playsInline preload="metadata" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- small admin thumbnail
              <img src={ad.mediaUrl} alt="" className="h-full w-full object-cover" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-stone-900 dark:text-stone-100">{ad.title}</p>
            <p className="truncate text-xs text-stone-500">
              {ad.mediaType === "video" ? "Video" : "Image"}
              {ad.linkUrl ? ` · links to ${new URL(ad.linkUrl).hostname}` : ""}
              {ad.active ? "" : " · hidden"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <form action={moveAd.bind(null, ad.id, -1)}>
              <button className={btn} disabled={i === 0} aria-label={`Move ${ad.title} earlier`}>↑</button>
            </form>
            <form action={moveAd.bind(null, ad.id, 1)}>
              <button className={btn} disabled={i === ads.length - 1} aria-label={`Move ${ad.title} later`}>↓</button>
            </form>
            <form action={toggleAd.bind(null, ad.id)}>
              <button className={btn}>{ad.active ? "Hide" : "Show"}</button>
            </form>
            <RemoveAdButton id={ad.id} title={ad.title} className={`${btn} hover:text-red-700`} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function ManageAdsPage() {
  if (!adsAdminEnabled) notFound();

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
      <Link href="/budget" className="text-sm text-stone-600 hover:underline dark:text-stone-400">
        ← Back to Budget Tracker
      </Link>
      <h1 className="mt-3 font-serif text-3xl font-semibold text-stone-900 dark:text-stone-50">Manage ads</h1>
      <p className="mb-6 text-sm text-stone-600 dark:text-stone-400">
        Upload images or videos for the sponsored slideshow. This page only works on your own computer; the live
        site shows the ads but can&apos;t change them.
      </p>

      <section className={`${card} mb-6`}>
        <h2 className="mb-4 text-sm font-semibold text-stone-900 dark:text-stone-100">Upload a new ad</h2>
        <AdUploader />
      </section>

      <section className={card}>
        <h2 className="mb-2 text-sm font-semibold text-stone-900 dark:text-stone-100">Slideshow order</h2>
        <Suspense fallback={<p className="text-sm text-stone-500">Loading ads…</p>}>
          <AdList />
        </Suspense>
      </section>
    </main>
  );
}
