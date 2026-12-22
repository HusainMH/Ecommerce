import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { db } from "@/lib/db";
import { AD_STATUS_LABEL, CAN_PAY, formatKwd } from "@/lib/ad-plans";
import { isAdmin, requireUser } from "@/lib/auth";
import { GreedyFace } from "../budget/greedy-face";
import { AdSubmitForm } from "./ad-submit-form";
import { approveAd, rejectAd } from "./actions";
import { LiveRefresh } from "./live-refresh";
import { PayButton } from "./pay-button";
import { PaymentBadge } from "./payment-badge";

export const metadata: Metadata = { title: "Advertise · Budget Tracker" };

const card =
  "rounded-2xl border border-stone-200 bg-white/85 p-5 shadow-sm backdrop-blur dark:border-stone-800 dark:bg-stone-900/75";
const btn = "rounded-md px-3 py-1.5 text-xs font-semibold";

function day(d: Date | null) {
  return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
}

function Thumb({ url, video }: { url: string; video: boolean }) {
  return (
    <div className="h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-stone-200 dark:bg-stone-800">
      {video ? (
        <video src={url} className="h-full w-full object-cover" muted playsInline preload="metadata" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- small thumbnail
        <img src={url} alt="" className="h-full w-full object-cover" />
      )}
    </div>
  );
}

async function Content() {
  await io(); // the session check and database reads use the current time: render per request
  const user = await requireUser("/advertise");
  const [plans, myAds, admin] = await Promise.all([
    db.adPlan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.ad.findMany({
      where: { ownerId: user.id },
      orderBy: { createdAt: "desc" },
      include: { plan: { select: { label: true, priceFils: true } } },
    }),
    isAdmin(user.id),
  ]);
  const allAds = admin
    ? await db.ad.findMany({
        where: { ownerId: { not: null } },
        orderBy: { createdAt: "desc" },
        include: { plan: { select: { label: true, priceFils: true } } },
      })
    : [];
  const review = allAds.filter((a) => a.status === "in_review" && a.paymentStatus === "paid");

  return (
    <div className="space-y-6">
      <LiveRefresh />

      {admin && (
        <>
          <section className={`${card} border-caramel-300 dark:border-caramel-800`}>
            <h2 className="mb-1 text-sm font-semibold text-stone-900 dark:text-stone-100">Paid ads waiting for your approval</h2>
            <p className="mb-3 text-xs text-stone-500">Only you see this. Approved ads go live straight away for the days paid.</p>
            {review.length ? (
              <ul className="divide-y divide-stone-200 dark:divide-stone-800">
                {review.map((ad) => (
                  <li key={ad.id} className="flex items-center gap-3 py-3">
                    <Thumb url={ad.mediaUrl} video={ad.mediaType === "video"} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-stone-900 dark:text-stone-100">{ad.title}</p>
                      <p className="truncate text-xs text-stone-500">
                        {ad.company ?? "Advertiser"} · {ad.plan?.label} · {ad.plan ? formatKwd(ad.plan.priceFils) : ""}
                      </p>
                    </div>
                    <form action={approveAd.bind(null, ad.id)}>
                      <button className={`${btn} bg-emerald-700 text-white hover:bg-emerald-800`}>Approve</button>
                    </form>
                    <form action={rejectAd.bind(null, ad.id)}>
                      <button className={`${btn} text-stone-600 hover:bg-stone-500/10 hover:text-red-700 dark:text-stone-400`}>
                        Reject
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-500">Nothing waiting right now.</p>
            )}
          </section>

          <section className={card}>
            <h2 className="mb-1 text-sm font-semibold text-stone-900 dark:text-stone-100">All advertiser payments</h2>
            <p className="mb-3 text-xs text-stone-500">Updates live. Only the payment webhook can mark an ad as paid.</p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Ad</th>
                    <th className="py-2 pr-3 font-medium">Plan</th>
                    <th className="py-2 pr-3 font-medium">Payment</th>
                    <th className="py-2 font-medium">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                  {allAds.map((ad) => (
                    <tr key={ad.id} className="text-stone-800 dark:text-stone-200">
                      <td className="max-w-48 truncate py-2 pr-3">{ad.title}</td>
                      <td className="whitespace-nowrap py-2 pr-3 text-stone-500">
                        {ad.plan ? `${ad.plan.label} · ${formatKwd(ad.plan.priceFils)}` : "—"}
                      </td>
                      <td className="py-2 pr-3"><PaymentBadge status={ad.paymentStatus} /></td>
                      <td className="whitespace-nowrap py-2 text-xs text-stone-500">{AD_STATUS_LABEL[ad.status] ?? ad.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <section className={card}>
        <h2 className="mb-1 text-sm font-semibold text-stone-900 dark:text-stone-100">Put your ad in front of savers</h2>
        <p className="mb-4 text-xs text-stone-500">
          Your image or video appears in the &ldquo;Offers for you&rdquo; slideshow on every budget page.{" "}
          {plans.map((p) => `${p.label}: ${formatKwd(p.priceFils)}`).join(" · ")}.
        </p>
        <AdSubmitForm plans={plans.map((p) => ({ id: p.id, label: p.label, priceFils: p.priceFils }))} />
      </section>

      <section className={card}>
        <h2 className="mb-2 text-sm font-semibold text-stone-900 dark:text-stone-100">Your ads</h2>
        {myAds.length ? (
          <ul className="divide-y divide-stone-200 dark:divide-stone-800">
            {myAds.map((ad) => (
              <li key={ad.id} className="flex items-center gap-3 py-3">
                <Thumb url={ad.mediaUrl} video={ad.mediaType === "video"} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-stone-900 dark:text-stone-100">{ad.title}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <PaymentBadge status={ad.paymentStatus} />
                    <span>
                      {AD_STATUS_LABEL[ad.status] ?? ad.status}
                      {ad.status === "live" && ad.endsAt ? ` until ${day(ad.endsAt)}` : ""}
                    </span>
                  </p>
                </div>
                {ad.status === "unpaid" && CAN_PAY.includes(ad.paymentStatus) && (
                  <PayButton
                    adId={ad.id}
                    label={
                      ad.paymentStatus === "awaiting_payment"
                        ? "Continue payment"
                        : ad.paymentStatus === "pending"
                          ? "Pay now"
                          : "Try again"
                    }
                  />
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone-500">You haven&apos;t submitted an ad yet.</p>
        )}
      </section>
    </div>
  );
}

export default function AdvertisePage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
      <Link href="/budget" className="text-sm text-stone-600 hover:underline dark:text-stone-400">
        ← Back to Budget Tracker
      </Link>
      <div className="mb-6 mt-3 flex items-center gap-3">
        <GreedyFace className="h-10 w-10 drop-shadow" title="Budget Tracker logo" />
        <h1 className="font-serif text-3xl font-semibold text-stone-900 dark:text-stone-50">Advertise with us</h1>
      </div>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-stone-300/40 dark:bg-stone-800/60" />}>
        <Content />
      </Suspense>
    </main>
  );
}
