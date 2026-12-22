// Edge function: starts a Tap Payments checkout for an ad ("booking").
//
// POST { "adId": "..." }  ->  { "url": "https://checkout.tap.company/..." }
// Needs the publishable key (apikey header) and the signed-in advertiser's token (Authorization: Bearer ...).
//
// Trust boundary: the ONLY thing read from the request body is adId. The amount, currency and
// reference come from the database (the AdPlan price list), so editing the request in DevTools
// can't change what the customer pays.

import { createClient } from "npm:@supabase/supabase-js@2.120.1";

const TAP_API = "https://api.tap.company/v2";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const LIVE_SITE = "https://budget-tracker-psi-nine-41.vercel.app";
const REUSE_CHECKOUT_MS = 25 * 60 * 1000; // Tap's hosted page stays valid for 30 minutes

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

// Service role: the only role allowed to change Ad.paymentStatus (enforced by a database trigger).
const db = createClient(SUPABASE_URL, serviceKey(), { auth: { persistSession: false } });

function siteOrigin(origin: string | null): string | null {
  if (!origin) return null;
  return origin === LIVE_SITE ||
      /^https:\/\/budget-tracker-[a-z0-9-]+\.vercel\.app$/.test(origin) ||
      /^http:\/\/localhost:\d+$/.test(origin)
    ? origin
    : null;
}

function cors(origin: string | null): HeadersInit {
  return {
    "Access-Control-Allow-Origin": siteOrigin(origin) ?? LIVE_SITE,
    "Access-Control-Allow-Headers": "apikey, content-type, authorization, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

function json(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json" },
  });
}

function hasProjectKey(req: Request): boolean {
  const given = req.headers.get("apikey");
  if (!given) return false;
  try {
    const keys = Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}"));
    return keys.includes(given) || given === Deno.env.get("SUPABASE_ANON_KEY");
  } catch {
    return given === Deno.env.get("SUPABASE_ANON_KEY");
  }
}

/** The signed-in user, checked by Supabase Auth from the Authorization header. */
async function currentUser(req: Request): Promise<{ id: string; email: string } | null> {
  const auth = req.headers.get("authorization") ?? "";
  if (!/^Bearer\s+\S+\.\S+\.\S+$/.test(auth)) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: req.headers.get("apikey") ?? "", Authorization: auth },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const user = await res.json();
    return user?.role === "authenticated" && typeof user.id === "string"
      ? { id: user.id, email: String(user.email ?? "") }
      : null;
  } catch {
    return null;
  }
}

function utcMs(timestamp: string): number {
  return Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(timestamp) ? timestamp : `${timestamp}Z`);
}

/** An open checkout for this ad that the customer can continue (double-tap protection). */
async function openCheckout(adId: string): Promise<string | null> {
  const { data } = await db
    .from("Payment")
    .select("tapUrl, createdAt")
    .eq("adId", adId)
    .eq("status", "INITIATED")
    .not("tapUrl", "is", null)
    .order("createdAt", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data && Date.now() - utcMs(data.createdAt) < REUSE_CHECKOUT_MS ? data.tapUrl : null;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405, origin);
  if (!hasProjectKey(req)) return json({ error: "Missing or wrong apikey" }, 401, origin);
  const user = await currentUser(req);
  if (!user) return json({ error: "Please sign in" }, 401, origin);
  const tapKey = tapSecret();
  if (!tapKey) return json({ error: "Payments aren't set up yet" }, 503, origin);

  // Read ONLY the ad id. Any amount/price/currency in the body is ignored.
  let adId = "";
  try {
    const body = await req.json();
    adId = typeof body?.adId === "string" ? body.adId : "";
  } catch { /* handled below */ }
  if (!/^[a-z0-9]{20,40}$/.test(adId)) return json({ error: "Send { \"adId\": \"...\" }" }, 400, origin);

  // 1. The booking and its price, from the database.
  const { data: ad, error } = await db
    .from("Ad")
    .select('id, title, company, ownerId, status, paymentStatus, plan:AdPlan ( id, label, days, priceFils, active )')
    .eq("id", adId)
    .maybeSingle();
  if (error) {
    console.error(`initiate-payment: lookup failed: ${error.message}`);
    return json({ error: "Please try again" }, 500, origin);
  }
  // deno-lint-ignore no-explicit-any
  const plan = (ad as any)?.plan as { label: string; days: number; priceFils: number; active: boolean } | null;
  if (!ad || ad.ownerId !== user.id) return json({ error: "Ad not found" }, 404, origin);
  if (ad.paymentStatus === "paid" || ad.status !== "unpaid") return json({ error: "This ad is already paid" }, 409, origin);
  if (!plan?.active) return json({ error: "That plan isn't available any more" }, 409, origin);

  // 2. Double tap: if a checkout is already open, send the customer back to it instead of charging twice.
  if (ad.paymentStatus === "awaiting_payment") {
    const url = await openCheckout(adId);
    if (url) {
      console.log(`initiate-payment: ad ${adId} already has an open checkout; reusing it`);
      return json({ url, reused: true }, 200, origin);
    }
  }

  // 3. Claim the booking atomically: only one request can move it to awaiting_payment.
  const { data: claimed } = await db
    .from("Ad")
    .update({ paymentStatus: "awaiting_payment", paymentStartedAt: new Date().toISOString() })
    .eq("id", adId)
    .in("paymentStatus", ["pending", "failed", "expired", "awaiting_payment"])
    .or(`paymentStatus.neq.awaiting_payment,paymentStartedAt.lt.${new Date(Date.now() - REUSE_CHECKOUT_MS).toISOString()}`)
    .select("id");
  if (!claimed?.length) {
    const url = await openCheckout(adId);
    if (url) return json({ url, reused: true }, 200, origin);
    console.log(`initiate-payment: duplicate request for ad ${adId} ignored (payment already starting)`);
    return json({ error: "Payment is already starting. Please wait a moment." }, 409, origin);
  }

  // 4. Record the attempt and create the Tap charge with the server-side amount.
  const paymentId = crypto.randomUUID();
  const now = new Date().toISOString();
  const { error: insertError } = await db.from("Payment").insert({
    id: paymentId,
    userId: user.id,
    adId,
    amountFils: plan.priceFils,
    currency: "KWD",
    status: "INITIATED",
    updatedAt: now,
  });
  if (insertError) {
    console.error(`initiate-payment: couldn't record payment: ${insertError.message}`);
    await db.from("Ad").update({ paymentStatus: "failed" }).eq("id", adId);
    return json({ error: "Please try again" }, 500, origin);
  }

  const site = siteOrigin(origin) ?? LIVE_SITE;
  const res = await fetch(`${TAP_API}/charges`, {
    method: "POST",
    headers: { Authorization: `Bearer ${tapKey}`, accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      amount: plan.priceFils / 1000,
      currency: "KWD",
      threeDSecure: true,
      save_card: false,
      description: `Ad "${String(ad.title).slice(0, 80)}" for ${plan.label}`,
      reference: { transaction: adId, order: paymentId, idempotent: paymentId },
      metadata: { adId, paymentId },
      customer: { first_name: String(ad.company || "Advertiser").slice(0, 50), email: user.email },
      source: { id: "src_all" },
      post: { url: `${SUPABASE_URL}/functions/v1/payment-webhook` },
      redirect: { url: `${site}/advertise/return?ad=${adId}` },
    }),
    signal: AbortSignal.timeout(15000),
  }).catch((e) => e as Error);

  const charge = res instanceof Response ? await res.json().catch(() => null) : null;
  if (!(res instanceof Response) || !res.ok || !charge?.id || !charge?.transaction?.url) {
    const reason = res instanceof Response
      ? `${res.status} ${charge?.errors?.[0]?.description ?? ""}`
      : (res as Error).message;
    console.error(`initiate-payment: Tap refused the charge for ad ${adId}: ${String(reason).slice(0, 200)}`);
    await db.from("Payment").update({ status: "ERROR", updatedAt: new Date().toISOString() }).eq("id", paymentId);
    await db.from("Ad").update({ paymentStatus: "failed" }).eq("id", adId);
    return json({ error: "The payment page couldn't open. Please try again." }, 502, origin);
  }

  await db
    .from("Payment")
    .update({ tapChargeId: charge.id, tapUrl: charge.transaction.url, updatedAt: new Date().toISOString() })
    .eq("id", paymentId);
  console.log(`initiate-payment: ad ${adId} -> charge ${charge.id} for ${plan.priceFils / 1000} KWD`);
  return json({ url: charge.transaction.url }, 200, origin);
});
