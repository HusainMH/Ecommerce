"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { ADS_BUCKET, AD_IMAGE_TYPES, AD_VIDEO_TYPES, adsAdminEnabled } from "@/lib/ads";
import { supabaseAdmin } from "@/lib/supabase-admin";

function requireAdmin() {
  if (!adsAdminEnabled) throw new Error("Managing ads is only available on your own computer.");
}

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

/** Step 1: a one-time signed URL so the browser can upload the file straight to the bucket. */
export async function startAdUpload(
  contentType: string,
): Promise<{ ok: true; path: string; token: string } | { ok: false; error: string }> {
  requireAdmin();
  if (![...AD_IMAGE_TYPES, ...AD_VIDEO_TYPES].includes(contentType)) {
    return { ok: false, error: "Use a JPG, PNG, WebP, GIF, AVIF, MP4, WebM or MOV file." };
  }
  try {
    const path = `${randomUUID()}.${EXT[contentType]}`;
    const { data, error } = await supabaseAdmin().storage.from(ADS_BUCKET).createSignedUploadUrl(path);
    if (error) return { ok: false, error: error.message };
    return { ok: true, path: data.path, token: data.token };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

const adInput = z.object({
  title: z.string().trim().min(1, "Give the ad a headline").max(120),
  path: z.string().regex(/^[0-9a-f-]{36}\.[a-z0-9]+$/, "Upload the file first"),
  mediaType: z.enum(["image", "video"]),
  linkUrl: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(z.url({ protocol: /^https?$/, error: "Link must start with http:// or https://" }).optional()),
});

/** Step 2: after the upload finishes, save the ad so it joins the slideshow. */
export async function createAd(input: z.input<typeof adInput>): Promise<{ ok: boolean; error?: string }> {
  requireAdmin();
  const parsed = adInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid ad" };

  const { path, ...rest } = parsed.data;
  const mediaUrl = supabaseAdmin().storage.from(ADS_BUCKET).getPublicUrl(path).data.publicUrl;
  const last = await db.ad.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  await db.ad.create({ data: { ...rest, mediaUrl, sortOrder: (last?.sortOrder ?? 0) + 1 } });
  refresh();
  return { ok: true };
}

export async function toggleAd(id: string) {
  requireAdmin();
  const ad = await db.ad.findUnique({ where: { id }, select: { active: true } });
  if (!ad) return;
  await db.ad.update({ where: { id }, data: { active: !ad.active } });
  refresh();
}

export async function moveAd(id: string, direction: -1 | 1) {
  requireAdmin();
  const ads = await db.ad.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true } });
  const i = ads.findIndex((a) => a.id === id);
  const j = i + direction;
  if (i === -1 || j < 0 || j >= ads.length) return;
  [ads[i], ads[j]] = [ads[j], ads[i]];
  await db.$transaction(ads.map((a, index) => db.ad.update({ where: { id: a.id }, data: { sortOrder: index } })));
  refresh();
}

/** The file's path inside the ads bucket, if the URL points there. */
function bucketPath(mediaUrl: string): string | null {
  const marker = `/storage/v1/object/public/${ADS_BUCKET}/`;
  const at = mediaUrl.indexOf(marker);
  return at === -1 ? null : decodeURIComponent(mediaUrl.slice(at + marker.length));
}

export async function deleteAd(id: string) {
  requireAdmin();
  const ad = await db.ad.findUnique({ where: { id }, select: { mediaUrl: true } });
  if (!ad) return;
  await db.ad.delete({ where: { id } });
  const path = bucketPath(ad.mediaUrl);
  if (path) {
    // The ad is gone either way; a leftover file only costs a little storage.
    await supabaseAdmin().storage.from(ADS_BUCKET).remove([path]).catch(() => {});
  }
  refresh();
}
