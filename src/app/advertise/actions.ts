"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { ADS_BUCKET } from "@/lib/ads";
import { isAdmin, requireUser } from "@/lib/auth";

const VIDEO_EXT = ["mp4", "webm", "mov"];

const adInput = z.object({
  company: z.string().trim().min(1, "Enter your company name").max(60),
  title: z.string().trim().min(1, "Give the ad a headline").max(120),
  linkUrl: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(z.url({ protocol: /^https?$/, error: "The link must start with http:// or https://" }).optional()),
  plan: z.string().min(1, "Choose a plan"),
  mediaPath: z.string().min(1, "Upload your image or video first"),
});

export type SubmitAdState = {
  adId?: string;
  errors?: Partial<Record<keyof z.infer<typeof adInput> | "form", string[]>>;
};

/**
 * Saves the advertiser's ad as a booking that isn't paid yet (payment status "pending").
 * Paying happens separately: the Pay button calls the initiate-payment edge function.
 */
export async function submitAd(_prev: SubmitAdState, formData: FormData): Promise<SubmitAdState> {
  const user = await requireUser("/advertise");
  const parsed = adInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };
  const { company, title, linkUrl, plan: planId, mediaPath } = parsed.data;

  const plan = await db.adPlan.findFirst({ where: { id: planId, active: true } });
  if (!plan) return { errors: { plan: ["Choose a plan"] } };

  // The file must be in this user's own folder of the ads bucket.
  const match = mediaPath.match(/^([0-9a-f-]{36})\/[0-9a-f-]{36}\.(jpg|png|webp|gif|avif|mp4|webm|mov)$/);
  if (!match || match[1] !== user.id) return { errors: { mediaPath: ["Please upload the file again."] } };

  const ad = await db.ad.create({
    data: {
      title,
      company,
      linkUrl,
      mediaUrl: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${ADS_BUCKET}/${mediaPath}`,
      mediaType: VIDEO_EXT.includes(match[2]) ? "video" : "image",
      active: false,
      status: "unpaid",
      ownerId: user.id,
      planId: plan.id,
      planDays: plan.days,
    },
  });
  refresh();
  return { adId: ad.id };
}

async function requireAdmin() {
  const user = await requireUser("/advertise");
  if (!(await isAdmin(user.id))) throw new Error("Only the site owner can do this.");
}

/** Admin: a paid ad goes live now and runs for the days that were paid for. */
export async function approveAd(id: string) {
  await requireAdmin();
  const ad = await db.ad.findFirst({ where: { id, status: "in_review", paymentStatus: "paid" } });
  if (!ad) return;
  const now = new Date();
  const last = await db.ad.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  await db.ad.update({
    where: { id },
    data: {
      status: "live",
      active: true,
      startsAt: now,
      endsAt: new Date(now.getTime() + (ad.planDays ?? 7) * 24 * 60 * 60 * 1000),
      sortOrder: (last?.sortOrder ?? 0) + 1,
    },
  });
  refresh();
}

/** Admin: turn down a paid ad (refund it from the Tap dashboard). */
export async function rejectAd(id: string) {
  await requireAdmin();
  await db.ad.updateMany({ where: { id, status: "in_review" }, data: { status: "rejected", active: false } });
  refresh();
}
