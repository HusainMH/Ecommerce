/** Optional receipt photos for expenses, stored in the public Supabase "receipts" bucket. */
export const RECEIPTS_BUCKET = "receipts";
export const RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/heic"];
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

/** Start of every public receipt link, e.g. https://<ref>.supabase.co/storage/v1/object/public/receipts/ */
export function receiptUrlPrefix(): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${RECEIPTS_BUCKET}/`;
}

/** A friendly reason to refuse a file, or null if it's fine. */
export function checkReceiptFile(file: File): string | null {
  if (!RECEIPT_TYPES.includes(file.type)) {
    return `Sorry, "${file.name}" isn't a photo. Please choose an image (JPG, PNG, WebP, GIF, AVIF or HEIC).`;
  }
  if (file.size > RECEIPT_MAX_BYTES) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    return `Sorry, that photo is ${mb} MB. Please choose one under 5 MB.`;
  }
  return null;
}
