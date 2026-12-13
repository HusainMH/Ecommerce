import Link from "next/link";
import { io } from "next/cache";
import { db } from "@/lib/db";
import {
  dayLabel,
  formatMoney,
  monthKey,
  monthLabel,
  monthRange,
  parseMonth,
  shiftMonth,
} from "@/lib/budget";
import { deleteExpense } from "./actions";
import { CategoryChart, type CategoryTotal } from "./category-chart";
import { ExpenseForm } from "./expense-form";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function todayIso() {
  const now = new Date();
  return `${monthKey(now)}-${String(now.getDate()).padStart(2, "0")}`;
}

export async function BudgetContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  await io();
  const now = new Date();
  const current = { year: now.getFullYear(), month: now.getMonth() + 1 };
  const { year, month } = parseMonth(params.month) ?? current;
  const isCurrentMonth = year === current.year && month === current.month;
  const { start, end } = monthRange(year, month);

  const expenses = await db.expense.findMany({
    where: { spentOn: { gte: start, lt: end } },
    orderBy: [{ spentOn: "desc" }, { createdAt: "desc" }],
  });

  const total = expenses.reduce((sum, e) => sum + e.amountCents, 0);
  const byCategory = new Map<string, CategoryTotal>();
  for (const e of expenses) {
    const row = byCategory.get(e.category) ?? { category: e.category, cents: 0, count: 0 };
    row.cents += e.amountCents;
    row.count += 1;
    byCategory.set(e.category, row);
  }
  const categories = [...byCategory.values()].sort((a, b) => b.cents - a.cents);
  const top = categories[0];

  const defaultDate = isCurrentMonth ? todayIso() : start.toISOString().slice(0, 10);

  return (
    <div className="space-y-8">
      <nav className="flex items-center justify-between">
        <Link
          href={`/budget?month=${shiftMonth(year, month, -1)}`}
          className="rounded-md px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          ← Previous
        </Link>
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">{monthLabel(year, month)}</h2>
        {isCurrentMonth ? (
          <span className="w-[5.5rem]" />
        ) : (
          <Link
            href={`/budget?month=${shiftMonth(year, month, 1)}`}
            className="rounded-md px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            Next →
          </Link>
        )}
      </nav>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Total spent</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
            {formatMoney(total)}
          </p>
        </div>
        <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Expenses</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
            {expenses.length}
          </p>
        </div>
        <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Biggest category</p>
          <p className="mt-1 truncate text-3xl font-semibold text-zinc-900 dark:text-zinc-100">
            {top ? top.category : "—"}
          </p>
          {top && (
            <p className="text-sm tabular-nums text-zinc-500">
              {formatMoney(top.cents)} · {((top.cents / total) * 100).toFixed(0)}%
            </p>
          )}
        </div>
      </section>

      <section className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Add an expense</h3>
        <ExpenseForm key={defaultDate} defaultDate={defaultDate} />
      </section>

      <section>
        <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Where it went</h3>
        {categories.length ? (
          <CategoryChart data={categories} total={total} />
        ) : (
          <p className="text-sm text-zinc-500">No spending recorded for {monthLabel(year, month)} yet.</p>
        )}
      </section>

      <section>
        <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">All expenses</h3>
        {expenses.length ? (
          <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500 dark:bg-zinc-900">
                <tr>
                  <th className="px-4 py-2 font-medium">Date</th>
                  <th className="px-4 py-2 font-medium">Category</th>
                  <th className="px-4 py-2 font-medium">What</th>
                  <th className="px-4 py-2 text-right font-medium">Amount</th>
                  <th className="px-4 py-2" aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {expenses.map((e) => (
                  <tr key={e.id} className="text-zinc-800 dark:text-zinc-200">
                    <td className="whitespace-nowrap px-4 py-2 text-zinc-600 dark:text-zinc-400">{dayLabel(e.spentOn)}</td>
                    <td className="whitespace-nowrap px-4 py-2">{e.category}</td>
                    <td className="px-4 py-2 text-zinc-600 dark:text-zinc-400">{e.note ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">{formatMoney(e.amountCents)}</td>
                    <td className="px-4 py-2 text-right">
                      <form action={deleteExpense.bind(null, e.id)}>
                        <button
                          type="submit"
                          aria-label={`Delete ${e.category} expense of ${formatMoney(e.amountCents)}`}
                          className="rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 hover:text-red-600 dark:hover:bg-zinc-800"
                        >
                          Delete
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-zinc-500">Nothing here yet. Add your first expense above.</p>
        )}
      </section>
    </div>
  );
}
