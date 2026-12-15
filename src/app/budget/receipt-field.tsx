"use client";

import { createClient } from "@supabase/supabase-js";
import { useState } from "react";
import { RECEIPTS_BUCKET, RECEIPT_TYPES, checkReceiptFile } from "@/lib/receipts";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/heic": "heic",
};

type Status =
  | { kind: "empty" }
  | { kind: "uploading"; preview: string }
  | { kind: "attached"; preview: string; url: string }
  | { kind: "error"; message: string };

/**
 * Optional receipt photo. The picked image goes straight to the public Supabase "receipts" bucket;
 * its link travels with the form in a hidden `receiptUrl` field.
 */
export function ReceiptField({ onBusyChange }: { onBusyChange: (busy: boolean) => void }) {
  const [status, setStatus] = useState<Status>({ kind: "empty" });

  async function pick(file: File | undefined) {
    if (!file) return setStatus({ kind: "empty" });
    const problem = checkReceiptFile(file);
    if (problem) return setStatus({ kind: "error", message: problem });

    const preview = URL.createObjectURL(file);
    setStatus({ kind: "uploading", preview });
    onBusyChange(true);
    try {
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        { auth: { persistSession: false } },
      );
      const path = `${crypto.randomUUID()}.${EXT[file.type]}`;
      const { error } = await supabase.storage
        .from(RECEIPTS_BUCKET)
        .upload(path, file, { contentType: file.type, cacheControl: "31536000" });
      if (error) throw error;
      const url = supabase.storage.from(RECEIPTS_BUCKET).getPublicUrl(path).data.publicUrl;
      setStatus({ kind: "attached", preview, url });
    } catch {
      setStatus({ kind: "error", message: "Sorry, the photo couldn't be uploaded. Please try again." });
    } finally {
      onBusyChange(false);
    }
  }

  return (
    <div>
      <label htmlFor="receipt" className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">
        Receipt photo (optional, up to 5 MB)
      </label>
      <div className="flex items-center gap-2">
        {(status.kind === "uploading" || status.kind === "attached") && (
          // eslint-disable-next-line @next/next/no-img-element -- local preview of the picked photo
          <img src={status.preview} alt="Receipt preview" className="h-9 w-9 shrink-0 rounded-md object-cover" />
        )}
        <input
          id="receipt"
          type="file"
          accept={RECEIPT_TYPES.join(",")}
          onChange={(e) => pick(e.target.files?.[0])}
          aria-describedby="receipt-status"
          className="block w-full min-w-0 text-xs text-stone-700 file:mr-2 file:rounded-md file:border-0 file:bg-caramel-100 file:px-2.5 file:py-2 file:text-xs file:font-semibold file:text-caramel-900 hover:file:bg-caramel-200 dark:text-stone-300"
        />
      </div>
      <input type="hidden" name="receiptUrl" value={status.kind === "attached" ? status.url : ""} />
      <p
        id="receipt-status"
        aria-live="polite"
        className={`mt-1 text-xs ${status.kind === "error" ? "text-red-600 dark:text-red-400" : "text-stone-500"}`}
      >
        {status.kind === "uploading" && "Uploading photo…"}
        {status.kind === "attached" && "✓ Photo attached"}
        {status.kind === "error" && status.message}
      </p>
    </div>
  );
}
