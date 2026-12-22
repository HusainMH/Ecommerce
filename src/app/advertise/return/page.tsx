import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { LiveRefresh } from "../live-refresh";
import { PaymentBadge } from "../payment-badge";

export const metadata: Metadata = { title: "Payment · Budget Tracker" };

const MESSAGES: Record<string, { icon: string; title: string; text: string }> = {
  paid: { icon: "🎉", title: "Payment received", text: "Thank you! Your ad is waiting for approval and will go live once it's approved." },
  awaiting_payment: {
    icon: "🤔",
    title: "Waiting for Tap to confirm…",
    text: "This page updates by itself as soon as the payment is confirmed. If you cancelled, you can try again from your ads.",
  },
  failed: { icon: "😕", title: "The payment didn't go through", text: "No money was taken. You can try again from your ads." },
  expired: { icon: "⌛", title: "This payment expired", text: "The checkout was left unfinished. You can start a new payment from your ads." },
  pending: { icon: "🧾", title: "Not paid yet", text: "You can pay from your ads." },
};

/**
 * Where Tap sends the customer back. This page only READS the booking's payment status; it never changes it.
 * Whatever is in the address bar (tap_id, ?status=success...) is ignored: only the webhook marks an ad paid.
 */
async function Result({ searchParams }: { searchParams: PageProps<"/advertise/return">["searchParams"] }) {
  await io(); // the session check and database read use the current time: render per request
  const sp = await searchParams;
  const user = await requireUser("/advertise");
  const adId = typeof sp.ad === "string" ? sp.ad : "";
  const ad = adId
    ? await db.ad.findFirst({ where: { id: adId, ownerId: user.id }, select: { title: true, paymentStatus: true } })
    : null;
  const m = MESSAGES[ad?.paymentStatus ?? "pending"] ?? MESSAGES.pending;

  return (
    <div role="status" className="rounded-2xl border border-stone-200 bg-white/85 p-6 dark:border-stone-800 dark:bg-stone-900/75">
      <LiveRefresh />
      <p className="text-3xl" aria-hidden>{ad ? m.icon : "🤷"}</p>
      <h1 className="mt-2 font-serif text-2xl font-semibold text-stone-900 dark:text-stone-50">
        {ad ? m.title : "We couldn't find that ad"}
      </h1>
      {ad && (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-stone-600 dark:text-stone-400">
          <span>&ldquo;{ad.title}&rdquo;</span>
          <PaymentBadge status={ad.paymentStatus} />
        </p>
      )}
      <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">{ad ? m.text : "Open your ads to see their status."}</p>
      <Link
        href="/advertise"
        className="mt-5 inline-block rounded-lg bg-caramel-700 px-4 py-2 text-sm font-semibold text-white hover:bg-caramel-800"
      >
        Go to your ads
      </Link>
    </div>
  );
}

export default function PaymentReturnPage({ searchParams }: PageProps<"/advertise/return">) {
  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 py-16 sm:px-6">
      <Suspense fallback={<div className="h-56 animate-pulse rounded-2xl bg-stone-300/40 dark:bg-stone-800/60" />}>
        <Result searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
