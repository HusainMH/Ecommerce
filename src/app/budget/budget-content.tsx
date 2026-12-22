import Link from "next/link";
import { io } from "next/cache";
import Image from "next/image";
import type { AdView } from "@/lib/ads";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { RECEIPTS_BUCKET, RECEIPT_LINK_SECONDS } from "@/lib/receipts";
import { createSupabaseServer } from "@/lib/supabase/server";
import {
  CATEGORIES,
  dayLabel,
  formatMoney,
  monthKey,
  monthLabel,
  monthRange,
  parseMonth,
  shiftMonth,
} from "@/lib/budget";
import { deleteExpense } from "./actions";
import { AdSlot } from "./ad-slot";
import { BudgetEditor } from "./budget-editor";
import { CategoryChart, type CategoryRow } from "./category-chart";
import { DiscountFinder } from "./discount-finder";
import { ExpenseForm } from "./expense-form";
import type { OfferView } from "./offer-card";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const card =
  "rounded-2xl border border-stone-200 bg-white/80 p-4 shadow-sm backdrop-blur dark:border-stone-800 dark:bg-stone-900/70";

function todayIso() {
  const now = new Date();
  return `${monthKey(now)}-${String(now.getDate()).padStart(2, "0")}`;
}

export async function BudgetContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const user = await requireUser(params.month ? `/budget?month=${params.month}` : "/budget");
  await io();
  const now = new Date();
  const current = { year: now.getFullYear(), month: now.getMonth() + 1 };
  const { year, month } = parseMonth(params.month) ?? current;
  const isCurrentMonth = year === current.year && month === current.month;
  const { start, end } = monthRange(year, month);

  const [expenses, targetRows, offerRows, adRows] = await Promise.all([
    db.expense.findMany({
      where: { userId: user.id, spentOn: { gte: start, lt: end } },
      orderBy: [{ spentOn: "desc" }, { createdAt: "desc" }],
    }),
    db.budgetTarget.findMany({ where: { userId: user.id } }),
    db.offer.findMany({
      where: { OR: [{ expiresAt: null }, { expiresAt: { gte: now } }] },
      orderBy: { createdAt: "asc" },
    }),
    db.ad.findMany({
      // Live ads only; paid ads stop showing when their time runs out.
      where: { active: true, status: "live", OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  // Receipt photos are private: make short-lived signed links, using the user's own sign-in.
  const receiptPaths = expenses.flatMap((e) => (e.receiptPath ? [e.receiptPath] : []));
  const receiptLinks = new Map<string, string>();
  if (receiptPaths.length) {
    const supabase = await createSupabaseServer();
    const { data } = await supabase.storage
      .from(RECEIPTS_BUCKET)
      .createSignedUrls(receiptPaths, RECEIPT_LINK_SECONDS);
    for (const link of data ?? []) {
      if (link.path && link.signedUrl) receiptLinks.set(link.path, link.signedUrl);
    }
  }

  const ads: AdView[] = adRows.map((a) => ({
    id: a.id,
    title: a.title,
    mediaUrl: a.mediaUrl,
    mediaType: a.mediaType === "video" ? "video" : "image",
    linkUrl: a.linkUrl,
  }));

  const targets = Object.fromEntries(targetRows.map((t) => [t.category, t.monthlyCents]));
  const idealTotal = targetRows.reduce((sum, t) => sum + t.monthlyCents, 0);
  const total = expenses.reduce((sum, e) => sum + e.amountCents, 0);

  const spent = new Map<string, { cents: number; count: number }>();
  for (const e of expenses) {
    const row = spent.get(e.category) ?? { cents: 0, count: 0 };
    row.cents += e.amountCents;
    row.count += 1;
    spent.set(e.category, row);
  }

  const rows: CategoryRow[] = CATEGORIES.filter((c) => spent.has(c) || targets[c] !== undefined)
    .map((c) => ({
      category: c,
      cents: spent.get(c)?.cents ?? 0,
      count: spent.get(c)?.count ?? 0,
      targetCents: targets[c] ?? null,
    }))
    .sort((a, b) => b.cents - a.cents || (b.targetCents ?? 0) - (a.targetCents ?? 0));

  // Suggest deals where the user overspends most, then where they spend most.
  const overBudget = rows
    .filter((r) => r.targetCents !== null && r.cents > r.targetCents)
    .sort((a, b) => b.cents - b.targetCents! - (a.cents - a.targetCents!))
    .map((r) => r.category);
  const topSpend = rows.filter((r) => r.cents > 0 && !overBudget.includes(r.category)).map((r) => r.category);
  const suggestedCategories = [...overBudget, ...topSpend].slice(0, 4);

  const offers: OfferView[] = offerRows.map((o) => ({
    id: o.id,
    title: o.title,
    merchant: o.merchant,
    category: o.category,
    discount: o.discount,
    code: o.code,
    url: o.url,
    isSample: o.isSample,
    expiresOn: o.expiresAt ? dayLabel(o.expiresAt) : null,
  }));
  const featured = offers.filter((o) => offerRows.find((r) => r.id === o.id)?.featured).slice(0, 2);

  const remaining = idealTotal - total;
  const defaultDate = isCurrentMonth ? todayIso() : start.toISOString().slice(0, 10);
  const top = rows.find((r) => r.cents > 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-6">
        <nav className={`${card} flex items-center justify-between py-2`}>
          <Link
            href={`/budget?month=${shiftMonth(year, month, -1)}`}
            className="rounded-lg px-3 py-1.5 text-sm text-stone-600 hover:bg-stone-500/10 dark:text-stone-400"
          >
            ← Previous
          </Link>
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">{monthLabel(year, month)}</h2>
          {isCurrentMonth ? (
            <span className="w-[5.5rem]" />
          ) : (
            <Link
              href={`/budget?month=${shiftMonth(year, month, 1)}`}
              className="rounded-lg px-3 py-1.5 text-sm text-stone-600 hover:bg-stone-500/10 dark:text-stone-400"
            >
              Next →
            </Link>
          )}
        </nav>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className={card}>
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Spent</p>
            <p className="mt-1 text-3xl font-bold tabular-nums text-stone-900 dark:text-stone-100">{formatMoney(total)}</p>
            <p className="text-sm text-stone-500">
              {expenses.length} {expenses.length === 1 ? "expense" : "expenses"}
              {top ? ` · most on ${top.category}` : ""}
            </p>
          </div>
          <div className={card}>
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Ideal budget</p>
            <p className="mt-1 text-3xl font-bold tabular-nums text-stone-900 dark:text-stone-100">
              {idealTotal > 0 ? formatMoney(idealTotal) : "—"}
            </p>
            <p className="text-sm text-stone-500">{idealTotal > 0 ? "per month" : "Set it below"}</p>
          </div>
          <div className={card}>
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              {idealTotal === 0 ? "Left to spend" : remaining >= 0 ? "Left to spend" : "Over budget"}
            </p>
            {idealTotal === 0 ? (
              <p className="mt-1 text-3xl font-bold text-stone-400">—</p>
            ) : (
              <p className="mt-1 flex items-center gap-2 text-3xl font-bold tabular-nums text-stone-900 dark:text-stone-100">
                <span aria-hidden className={`text-2xl ${remaining >= 0 ? "text-[var(--good)]" : "text-[var(--critical)]"}`}>
                  {remaining >= 0 ? "✓" : "▲"}
                </span>
                {formatMoney(Math.abs(remaining))}
              </p>
            )}
            {idealTotal > 0 && (
              <p className="text-sm text-stone-500">{Math.round((total / idealTotal) * 100)}% of your ideal used</p>
            )}
          </div>
        </section>

        <section className={card}>
          <h3 className="mb-3 font-serif text-base font-semibold text-stone-900 dark:text-stone-100">Add an expense</h3>
          <ExpenseForm key={defaultDate} defaultDate={defaultDate} />
        </section>

        <section className={card}>
          <h3 className="mb-3 font-serif text-base font-semibold text-stone-900 dark:text-stone-100">Spent vs. ideal, by category</h3>
          {rows.length ? (
            <CategoryChart rows={rows} total={total} />
          ) : (
            <p className="text-sm text-stone-500">
              No spending recorded for {monthLabel(year, month)} yet. Add an expense or set your ideal budget.
            </p>
          )}
        </section>

        <section className={card}>
          <BudgetEditor key={JSON.stringify(targets)} targets={targets} open={idealTotal === 0} />
        </section>

        <section className={card}>
          <h3 className="mb-3 font-serif text-base font-semibold text-stone-900 dark:text-stone-100">All expenses</h3>
          {expenses.length ? (
            <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
              <table className="w-full text-sm">
                <thead className="bg-stone-50/80 text-left text-xs uppercase tracking-wide text-stone-500 dark:bg-stone-900/80">
                  <tr>
                    <th className="px-4 py-2 font-medium">Date</th>
                    <th className="px-4 py-2 font-medium">Category</th>
                    <th className="px-4 py-2 font-medium">What</th>
                    <th className="px-4 py-2 text-right font-medium">Amount</th>
                    <th className="px-4 py-2" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                  {expenses.map((e) => {
                    const receipt = e.receiptPath ? receiptLinks.get(e.receiptPath) : undefined;
                    return (
                    <tr key={e.id} className="text-stone-800 dark:text-stone-200">
                      <td className="whitespace-nowrap px-4 py-2 text-stone-600 dark:text-stone-400">{dayLabel(e.spentOn)}</td>
                      <td className="whitespace-nowrap px-4 py-2">{e.category}</td>
                      <td className="px-4 py-2 text-stone-600 dark:text-stone-400">
                        <div className="flex items-center gap-2">
                          {receipt && (
                            <a
                              href={receipt}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open receipt photo${e.note ? ` for ${e.note}` : ""}`}
                              className="shrink-0"
                            >
                              {/* unoptimized: private photos load straight from Supabase, never cached by the image optimizer */}
                              <Image
                                src={receipt}
                                alt=""
                                width={36}
                                height={36}
                                unoptimized
                                className="h-9 w-9 rounded-md object-cover ring-1 ring-stone-300 dark:ring-stone-700"
                              />
                            </a>
                          )}
                          <span>{e.note ?? "—"}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">{formatMoney(e.amountCents)}</td>
                      <td className="px-4 py-2 text-right">
                        <form action={deleteExpense.bind(null, e.id)}>
                          <button
                            type="submit"
                            aria-label={`Delete ${e.category} expense of ${formatMoney(e.amountCents)}`}
                            className="rounded px-2 py-1 text-xs text-stone-500 hover:bg-stone-500/10 hover:text-red-600"
                          >
                            Delete
                          </button>
                        </form>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-stone-500">Nothing here yet. Add your first expense above.</p>
          )}
        </section>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
        <AdSlot ads={ads} offers={featured} />
        <DiscountFinder offers={offers} suggestedCategories={suggestedCategories} />
      </aside>
    </div>
  );
}
