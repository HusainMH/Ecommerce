// Edge function, run every hour by pg_cron: abandoned checkouts.
// Ads stuck at awaiting_payment for more than 1 hour (no webhook ever came) become expired,
// so the customer can start a fresh payment. Safe for anyone to trigger: it only expires stale attempts.

import { createClient } from "npm:@supabase/supabase-js@2.120.1";

function serviceKey(): string {
  try {
    const keys = Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"));
    if (typeof keys[0] === "string") return keys[0];
  } catch { /* fall back below */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
}
const db = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), { auth: { persistSession: false } });

const MAX_WAIT_MS = 60 * 60 * 1000;

Deno.serve(async () => {
  const cutoff = new Date(Date.now() - MAX_WAIT_MS).toISOString();
  const { data, error } = await db
    .from("Ad")
    .update({ paymentStatus: "expired" })
    .eq("paymentStatus", "awaiting_payment")
    .lt("paymentStartedAt", cutoff)
    .select("id");
  if (error) {
    console.error(`expire-payments: ${error.message}`);
    return Response.json({ error: "Couldn't expire payments" }, { status: 500 });
  }
  const ids = (data ?? []).map((a) => a.id);
  if (ids.length) {
    await db
      .from("Payment")
      .update({ status: "EXPIRED", updatedAt: new Date().toISOString() })
      .in("adId", ids)
      .eq("status", "INITIATED");
  }
  console.log(`expire-payments: ${ids.length} abandoned checkout(s) expired`);
  return Response.json({ expired: ids.length });
});
