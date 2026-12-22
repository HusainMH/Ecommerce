// Edge function: Tap Payments webhook (each charge's post.url points here).
// This is the ONLY place that marks an ad ("booking") as paid or failed.
//
// 1. Verify the `hashstring` header (HMAC-SHA256 of the charge fields with our Tap secret key).
// 2. Fetch the charge again from Tap and use that, never the posted body.
// 3. Check the amount and currency against what we charged.
// 4. Idempotent: a webhook for an ad that's already paid is acknowledged and ignored.

import { createClient } from "npm:@supabase/supabase-js@2.120.1";

const TAP_API = "https://api.tap.company/v2";
const DECIMALS: Record<string, number> = { KWD: 3, BHD: 3, OMR: 3, JOD: 3 };
const FAILED = ["FAILED", "DECLINED", "RESTRICTED", "VOID", "TIMEDOUT", "UNKNOWN", "CANCELLED", "ABANDONED"];

/** The Tap key from Supabase Secrets, without stray spaces, line breaks, hidden characters or quotes from pasting. */
function tapSecret(): string | null {
  const raw = Deno.env.get("TAP_SECRET_KEY");
  if (!raw) return null;
  const key = raw.replace(/[^\x21-\x7e]/g, "").replace(/^["'`]+|["'`]+$/g, "");
  if (!/^sk_(test|live)_[A-Za-z0-9]+$/.test(key)) {
    const odd = [...raw]
      .map((ch, i) => (/[A-Za-z0-9_]/.test(ch) ? null : `position ${i + 1} is U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`))
      .filter(Boolean);
    const start = /^sk_(test|live)_/.test(key) ? "starts with sk_test_/sk_live_" : "does NOT start with sk_test_ or sk_live_";
    console.error(`TAP_SECRET_KEY looks wrong (length ${raw.length}, ${start}; unexpected characters: ${odd.join(", ") || "none"})`);
    return null;
  }
  return key;
}
function serviceKey(): string {
  try {
    const keys = Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"));
    if (typeof keys[0] === "string") return keys[0];
  } catch { /* fall back below */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
}
const db = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), { auth: { persistSession: false } });

type Charge = {
  id: string;
  status: string;
  amount: number;
  currency: string;
  reference?: { gateway?: string; payment?: string };
  transaction?: { created?: string | number };
  response?: { code?: string; message?: string };
};

const ok = (body: Record<string, unknown> = { received: true }) => Response.json(body, { status: 200 });

async function hmacHex(key: string, text: string): Promise<string> {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(text)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Tap's documented hashstring: x_id..x_amount..x_currency..x_gateway_reference..x_payment_reference..x_status..x_created.. */
async function validHashstring(c: Charge, header: string | null, key: string): Promise<boolean> {
  if (!header) return false;
  const given = header.trim().toLowerCase();
  // Tap's docs don't pin down how the amount is written, so accept its currency-decimals form or the plain number.
  const amounts = new Set([Number(c.amount).toFixed(DECIMALS[c.currency] ?? 2), String(c.amount)]);
  for (const amount of amounts) {
    const text =
      `x_id${c.id}x_amount${amount}x_currency${c.currency}` +
      `x_gateway_reference${c.reference?.gateway ?? ""}x_payment_reference${c.reference?.payment ?? ""}` +
      `x_status${c.status}x_created${c.transaction?.created ?? ""}`;
    const expected = await hmacHex(key, text);
    if (expected.length !== given.length) continue;
    let diff = 0;
    for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
    if (diff === 0) return true;
  }
  return false;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return Response.json({ error: "Use POST" }, { status: 405 });
  const key = tapSecret();
  if (!key) return Response.json({ error: "Payments aren't set up" }, { status: 503 });

  let posted: Charge;
  try {
    posted = JSON.parse(await req.text());
  } catch {
    return Response.json({ error: "Expected JSON" }, { status: 400 });
  }
  if (typeof posted?.id !== "string" || !/^chg_[A-Za-z0-9]+$/.test(posted.id)) {
    return Response.json({ error: "Not a charge" }, { status: 400 });
  }
  if (!(await validHashstring(posted, req.headers.get("hashstring"), key))) {
    console.warn(`payment-webhook: rejected ${posted.id}: hashstring didn't match`);
    return Response.json({ error: "Bad signature" }, { status: 401 });
  }

  // Tap's own current record of the charge.
  const res = await fetch(`${TAP_API}/charges/${posted.id}`, {
    headers: { Authorization: `Bearer ${key}`, accept: "application/json" },
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  if (!res?.ok) {
    console.error(`payment-webhook: couldn't fetch ${posted.id} from Tap (${res?.status ?? "network"}); asking Tap to retry`);
    return Response.json({ error: "Try again" }, { status: 500 });
  }
  const charge = (await res.json()) as Charge;

  const { data: payment } = await db
    .from("Payment")
    .select('id, adId, amountFils, currency, status, ad:Ad ( id, paymentStatus, status )')
    .eq("tapChargeId", charge.id)
    .maybeSingle();
  if (!payment) {
    console.warn(`payment-webhook: ${charge.id} doesn't match any payment; ignored`);
    return ok({ received: true, ignored: "unknown charge" });
  }
  // deno-lint-ignore no-explicit-any
  const ad = (payment as any).ad as { id: string; paymentStatus: string; status: string } | null;
  const now = new Date().toISOString();

  // Idempotency: the booking is already paid, so a repeat (or late) webhook changes nothing.
  if (ad?.paymentStatus === "paid") {
    console.log(`payment-webhook: duplicate webhook ignored for ${charge.id} (ad ${ad.id} already paid)`);
    return ok({ received: true, duplicate: true });
  }

  const amountOk = Math.round(Number(charge.amount) * 1000) === payment.amountFils && charge.currency === payment.currency;

  if (charge.status === "CAPTURED") {
    if (!amountOk) {
      console.error(`payment-webhook: ${charge.id} captured ${charge.amount} ${charge.currency} but we charged ${payment.amountFils / 1000} ${payment.currency}; NOT marking paid`);
      await db.from("Payment").update({ status: "MISMATCH", updatedAt: now }).eq("id", payment.id);
      return ok({ received: true, mismatch: true });
    }
    await db.from("Payment").update({ status: "CAPTURED", updatedAt: now }).eq("id", payment.id);
    if (ad) {
      // One atomic update. A late capture still wins over failed/expired: the money was taken.
      const patch = ad.status === "unpaid" ? { paymentStatus: "paid", status: "in_review" } : { paymentStatus: "paid" };
      const { error } = await db.from("Ad").update(patch).eq("id", ad.id).neq("paymentStatus", "paid");
      if (error) {
        console.error(`payment-webhook: couldn't mark ad ${ad.id} paid: ${error.message}; asking Tap to retry`);
        return Response.json({ error: "Try again" }, { status: 500 });
      }
    }
    console.log(`payment-webhook: ${charge.id} CAPTURED -> ad ${ad?.id} paid`);
    return ok();
  }

  if (FAILED.includes(charge.status)) {
    const reason = `${charge.response?.code ?? ""} ${charge.response?.message ?? ""}`.trim();
    if (payment.status === charge.status) {
      console.log(`payment-webhook: duplicate webhook ignored for ${charge.id} (already ${charge.status})`);
      return ok({ received: true, duplicate: true });
    }
    await db.from("Payment").update({ status: charge.status, updatedAt: now }).eq("id", payment.id);
    if (ad) {
      // Only the attempt in progress can fail the booking.
      await db.from("Ad").update({ paymentStatus: "failed" }).eq("id", ad.id).eq("paymentStatus", "awaiting_payment");
    }
    console.log(`payment-webhook: ${charge.id} ${charge.status} (${reason || "no reason given"}) -> ad ${ad?.id} failed`);
    return ok();
  }

  console.log(`payment-webhook: ${charge.id} is ${charge.status}; nothing to do yet`);
  return ok();
});
