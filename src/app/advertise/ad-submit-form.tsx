"use client";

import { useActionState, useState } from "react";
import { AD_IMAGE_TYPES, AD_MAX_BYTES, AD_VIDEO_TYPES, ADS_BUCKET } from "@/lib/ads";
import { formatKwd } from "@/lib/ad-plans";
import { createSupabaseBrowser } from "@/lib/supabase/client";
import { submitAd, type SubmitAdState } from "./actions";
import { PayButton } from "./pay-button";

export type PlanOption = { id: string; label: string; priceFils: number };

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

type Upload =
  | { kind: "empty" }
  | { kind: "uploading"; preview: string; video: boolean }
  | { kind: "done"; preview: string; video: boolean; path: string }
  | { kind: "error"; message: string };

const input =
  "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-caramel-500 focus:outline-none focus:ring-2 focus:ring-caramel-500/30 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100";
const label = "mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400";

function Err({ messages }: { messages?: string[] }) {
  return messages?.length ? <p className="mt-1 text-xs text-red-600 dark:text-red-400">{messages[0]}</p> : null;
}

export function AdSubmitForm({ plans }: { plans: PlanOption[] }) {
  const [state, formAction, pending] = useActionState<SubmitAdState, FormData>(submitAd, {});
  const [upload, setUpload] = useState<Upload>({ kind: "empty" });

  async function pick(file: File | undefined) {
    if (!file) return setUpload({ kind: "empty" });
    const video = AD_VIDEO_TYPES.includes(file.type);
    if (!video && !AD_IMAGE_TYPES.includes(file.type)) {
      return setUpload({ kind: "error", message: "Please choose a JPG, PNG, WebP, GIF, AVIF, MP4, WebM or MOV file." });
    }
    if (file.size > AD_MAX_BYTES) {
      return setUpload({ kind: "error", message: `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 50 MB.` });
    }
    const preview = URL.createObjectURL(file);
    setUpload({ kind: "uploading", preview, video });
    try {
      const supabase = createSupabaseBrowser();
      const { data } = await supabase.auth.getClaims();
      const userId = data?.claims.sub;
      if (!userId) throw new Error("Not signed in");
      const path = `${userId}/${crypto.randomUUID()}.${EXT[file.type]}`;
      const { error } = await supabase.storage
        .from(ADS_BUCKET)
        .upload(path, file, { contentType: file.type, cacheControl: "31536000" });
      if (error) throw error;
      setUpload({ kind: "done", preview, video, path });
    } catch {
      setUpload({ kind: "error", message: "Sorry, the file couldn't be uploaded. Please try again." });
    }
  }

  const busy = pending || upload.kind === "uploading";
  const [plan, setPlan] = useState(plans[0]?.id ?? "");

  // Confirmation screen: the booking is saved (payment "pending"); now the customer pays.
  if (state.adId) {
    const chosen = plans.find((p) => p.id === plan);
    return (
      <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
        <p className="font-semibold">Your ad is saved.</p>
        <p className="mt-1">
          Pay {chosen ? formatKwd(chosen.priceFils) : "now"} to send it for approval. You&apos;ll pay on Tap&apos;s secure page.
        </p>
        <div className="mt-3">
          <PayButton adId={state.adId} label={`Pay now${chosen ? ` · ${formatKwd(chosen.priceFils)}` : ""}`} className="rounded-lg bg-caramel-700 px-4 py-2 text-sm font-semibold text-white hover:bg-caramel-800 disabled:opacity-60" />
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="company" className={label}>Company name</label>
          <input id="company" name="company" required maxLength={60} className={input} />
          <Err messages={state.errors?.company} />
        </div>
        <div>
          <label htmlFor="title" className={label}>Headline (shown on the ad)</label>
          <input id="title" name="title" required maxLength={120} className={input} />
          <Err messages={state.errors?.title} />
        </div>
      </div>
      <div>
        <label htmlFor="linkUrl" className={label}>Link when people tap the ad (optional)</label>
        <input id="linkUrl" name="linkUrl" type="url" placeholder="https://" className={input} />
        <Err messages={state.errors?.linkUrl} />
      </div>

      <div>
        <label htmlFor="media" className={label}>Image or video (up to 50 MB)</label>
        <div className="flex items-center gap-3">
          {(upload.kind === "uploading" || upload.kind === "done") &&
            (upload.video ? (
              <video src={upload.preview} className="h-14 w-12 shrink-0 rounded-md object-cover" muted playsInline />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- local preview of the picked file
              <img src={upload.preview} alt="Ad preview" className="h-14 w-12 shrink-0 rounded-md object-cover" />
            ))}
          <input
            id="media"
            type="file"
            accept={[...AD_IMAGE_TYPES, ...AD_VIDEO_TYPES].join(",")}
            onChange={(e) => pick(e.target.files?.[0])}
            aria-describedby="media-status"
            className="block w-full min-w-0 text-xs text-stone-700 file:mr-2 file:rounded-md file:border-0 file:bg-caramel-100 file:px-2.5 file:py-2 file:text-xs file:font-semibold file:text-caramel-900 hover:file:bg-caramel-200 dark:text-stone-300"
          />
        </div>
        <input type="hidden" name="mediaPath" value={upload.kind === "done" ? upload.path : ""} />
        <p
          id="media-status"
          aria-live="polite"
          className={`mt-1 text-xs ${upload.kind === "error" ? "text-red-600 dark:text-red-400" : "text-stone-500"}`}
        >
          {upload.kind === "uploading" && "Uploading…"}
          {upload.kind === "done" && "✓ File uploaded"}
          {upload.kind === "error" && upload.message}
        </p>
        <Err messages={state.errors?.mediaPath} />
      </div>

      <fieldset>
        <legend className={label}>How long should it run?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {plans.map((p) => (
            <label
              key={p.id}
              className="flex cursor-pointer items-center justify-between rounded-lg border border-stone-300 px-3 py-2.5 text-sm has-[:checked]:border-caramel-500 has-[:checked]:bg-caramel-50 dark:border-stone-700 dark:has-[:checked]:bg-caramel-900/30"
            >
              <span className="flex items-center gap-2">
                <input type="radio" name="plan" value={p.id} checked={plan === p.id} onChange={() => setPlan(p.id)} className="accent-caramel-600" />
                {p.label}
              </span>
              <span className="font-semibold tabular-nums">{formatKwd(p.priceFils)}</span>
            </label>
          ))}
        </div>
        <Err messages={state.errors?.plan} />
      </fieldset>

      {state.errors?.form && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
          {state.errors.form[0]}
        </p>
      )}

      <button
        type="submit"
        disabled={busy || upload.kind !== "done"}
        className="w-full rounded-lg bg-caramel-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-caramel-800 disabled:opacity-50"
      >
        {pending ? "Saving…" : "Save ad"}
      </button>
      <p className="text-center text-xs text-stone-500">
        Next you&apos;ll pay securely on Tap&apos;s page (KNET, cards, Apple Pay). Your ad goes live after we approve it.
      </p>
    </form>
  );
}
