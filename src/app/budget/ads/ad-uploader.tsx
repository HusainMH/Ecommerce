"use client";

import { createClient } from "@supabase/supabase-js";
import { useRef, useState } from "react";
import { ADS_BUCKET, AD_IMAGE_TYPES, AD_MAX_BYTES, AD_VIDEO_TYPES } from "@/lib/ads";
import { createAd, startAdUpload } from "./actions";

const field =
  "w-full rounded-lg border border-stone-300 bg-white/90 px-3 py-2 text-sm text-stone-900 outline-none focus:border-caramel-500 focus:ring-2 focus:ring-caramel-200 dark:border-stone-700 dark:bg-stone-900/90 dark:text-stone-100 dark:focus:ring-caramel-900";

export function AdUploader() {
  const formRef = useRef<HTMLFormElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<{ kind: "idle" | "busy" | "ok" | "error"; text?: string }>({ kind: "idle" });

  function pick(f: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
    setStatus({ kind: "idle" });
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) return setStatus({ kind: "error", text: "Choose an image or video first." });
    const isVideo = AD_VIDEO_TYPES.includes(file.type);
    if (!isVideo && !AD_IMAGE_TYPES.includes(file.type)) {
      return setStatus({ kind: "error", text: "Use a JPG, PNG, WebP, GIF, AVIF, MP4, WebM or MOV file." });
    }

    if (file.size > AD_MAX_BYTES) return setStatus({ kind: "error", text: "That file is over 50 MB." });

    const data = new FormData(e.currentTarget);
    setStatus({ kind: "busy", text: "Uploading…" });
    try {
      const ticket = await startAdUpload(file.type);
      if (!ticket.ok) return setStatus({ kind: "error", text: ticket.error });

      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      );
      const { error } = await supabase.storage
        .from(ADS_BUCKET)
        .uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type, cacheControl: "31536000" });
      if (error) return setStatus({ kind: "error", text: error.message });

      const result = await createAd({
        title: String(data.get("title") ?? ""),
        linkUrl: String(data.get("linkUrl") ?? ""),
        path: ticket.path,
        mediaType: isVideo ? "video" : "image",
      });
      if (!result.ok) return setStatus({ kind: "error", text: result.error });
      formRef.current?.reset();
      pick(null);
      setStatus({ kind: "ok", text: "Ad added to the slideshow." });
    } catch (err) {
      setStatus({ kind: "error", text: (err as Error).message || "Upload failed." });
    }
  }

  const busy = status.kind === "busy";

  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-[1fr_14rem]">
      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">Image or video</span>
          <input
            type="file"
            accept={[...AD_IMAGE_TYPES, ...AD_VIDEO_TYPES].join(",")}
            onChange={(e) => pick(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-stone-700 file:mr-3 file:rounded-lg file:border-0 file:bg-caramel-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-caramel-900 hover:file:bg-caramel-200 dark:text-stone-300"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">
            Headline (shown on the photo)
          </span>
          <input name="title" required maxLength={120} placeholder="e.g. Summer travel sale" className={field} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">
            Hidden link (optional): opens when someone clicks the ad; the address isn&apos;t shown
          </span>
          <input name="linkUrl" type="url" placeholder="https://…" className={field} />
        </label>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-caramel-600 px-4 py-2 text-sm font-semibold text-white hover:bg-caramel-700 disabled:opacity-50"
          >
            {busy ? "Uploading…" : "Upload ad"}
          </button>
          {status.text && status.kind !== "busy" && (
            <p
              aria-live="polite"
              className={`text-sm ${status.kind === "error" ? "text-red-700 dark:text-red-400" : "text-stone-600 dark:text-stone-400"}`}
            >
              {status.kind === "ok" ? "✓ " : ""}
              {status.text}
            </p>
          )}
        </div>
      </div>
      <div className="flex aspect-[4/5] items-center justify-center overflow-hidden rounded-xl border border-dashed border-stone-300 bg-stone-100/60 dark:border-stone-700 dark:bg-stone-900/60">
        {preview && file ? (
          AD_VIDEO_TYPES.includes(file.type) ? (
            <video src={preview} className="h-full w-full object-cover" muted autoPlay loop playsInline />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- local preview of a not-yet-uploaded file
            <img src={preview} alt="Preview" className="h-full w-full object-cover" />
          )
        ) : (
          <span className="px-4 text-center text-xs text-stone-500">Preview appears here</span>
        )}
      </div>
    </form>
  );
}
