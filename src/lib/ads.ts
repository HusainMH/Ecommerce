/**
 * Ads can only be managed while the app runs on your own computer (`npm run dev`).
 * On the live site the upload page and ad actions are switched off,
 * so visitors can't upload or remove anything.
 */
export const adsAdminEnabled = process.env.NODE_ENV === "development";

/** Supabase Storage bucket that holds the ad images and videos (public to view). */
export const ADS_BUCKET = "ads";

export const AD_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
export const AD_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const AD_MAX_BYTES = 50 * 1024 * 1024; // 50 MB, the Supabase free-plan file limit

export type AdView = {
  id: string;
  title: string;
  mediaUrl: string;
  mediaType: "image" | "video";
  linkUrl: string | null;
};
