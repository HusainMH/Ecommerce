/**
 * Optional receipt photos for expenses, stored in the private Supabase "receipts" bucket.
 * Each user's photos live in their own folder: "<userId>/<uuid>.<ext>".
 */
export const RECEIPTS_BUCKET = "receipts";
export const RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/heic"];
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
/** How long a signed link to a receipt photo works. */
export const RECEIPT_LINK_SECONDS = 60 * 60;

export const RECEIPT_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/heic": "heic",
};

/** True if `path` is a receipt file inside this user's own folder. */
export function isOwnReceiptPath(path: string, userId: string): boolean {
  const exts = Object.values(RECEIPT_EXT).join("|");
  const file = new RegExp(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(${exts})$`);
  return path.startsWith(`${userId}/`) && file.test(path.slice(userId.length + 1));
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
