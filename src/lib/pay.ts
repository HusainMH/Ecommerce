import { createSupabaseBrowser } from "./supabase/client";

/**
 * Asks the initiate-payment edge function for a Tap checkout page.
 * Sends ONLY the ad id: the price is looked up on the server from the AdPlan table.
 */
export async function initiatePayment(adId: string): Promise<{ url: string } | { error: string }> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  try {
    const { data } = await createSupabaseBrowser().auth.getSession();
    const token = data.session?.access_token;
    if (!base || !key || !token) return { error: "Please sign in again." };
    const res = await fetch(`${base}/functions/v1/initiate-payment`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ adId }),
      signal: AbortSignal.timeout(25000),
    });
    const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    return res.ok && body.url ? { url: body.url } : { error: body.error ?? "The payment page couldn't open." };
  } catch {
    return { error: "The payment page couldn't open. Check your connection and try again." };
  }
}
