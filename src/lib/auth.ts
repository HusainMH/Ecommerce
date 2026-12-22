import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { createSupabaseServer } from "./supabase/server";

export type CurrentUser = { id: string; email: string | null };

/**
 * The signed-in user, or null. Verifies the session token's signature (getClaims), so a forged cookie
 * doesn't count. Cached per request so several components can call it.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null };
});

/** True if this user has the admin role (set in the Profile table; nobody can give it to themselves). */
export const isAdmin = cache(async (userId: string): Promise<boolean> => {
  const profile = await db.profile.findUnique({ where: { userId }, select: { role: true } });
  return profile?.role === "admin";
});

/** The signed-in user; sends visitors who aren't signed in to the sign-in page. */
export async function requireUser(next = "/budget"): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}
