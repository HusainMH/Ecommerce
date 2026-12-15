import { formatMoney } from "@/lib/budget";

export type CategoryRow = {
  category: string;
  cents: number;
  count: number;
  targetCents: number | null;
};

function Status({ row }: { row: CategoryRow }) {
  if (row.targetCents === null) {
    return <span className="text-xs text-stone-500">No ideal set</span>;
  }
  const diff = row.targetCents - row.cents;
  if (diff >= 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-stone-600 dark:text-stone-400">
        <span aria-hidden className="font-bold text-[var(--good)]">✓</span>
        {formatMoney(diff)} left
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-800 dark:text-stone-200">
      <span aria-hidden className="font-bold text-[var(--critical)]">▲</span>
      {formatMoney(-diff)} over
    </span>
  );
}

/**
 * Actual spending per category as horizontal bars (one hue), with the ideal budget
 * drawn as a dashed reference line on each row. Status uses icon + label, never color alone.
 */
export function CategoryChart({ rows, total }: { rows: CategoryRow[]; total: number }) {
  const scaleMax = Math.max(1, ...rows.map((r) => Math.max(r.cents, r.targetCents ?? 0)));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-stone-600 dark:text-stone-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-r-[3px] bg-[var(--bar)]" /> Spent
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 border-l-[1.5px] border-dashed border-stone-500 dark:border-stone-300" /> Ideal budget
        </span>
      </div>
      <ul className="space-y-1" aria-label="Spending compared with ideal budget, by category">
        {rows.map((r) => {
          const share = total > 0 ? (r.cents / total) * 100 : 0;
          const width = (r.cents / scaleMax) * 100;
          const target = r.targetCents === null ? null : (r.targetCents / scaleMax) * 100;
          const detail = [
            `${r.category}: spent ${formatMoney(r.cents)}`,
            r.targetCents !== null ? `ideal ${formatMoney(r.targetCents)}` : "no ideal set",
            `${share.toFixed(1)}% of the month`,
            `${r.count} ${r.count === 1 ? "expense" : "expenses"}`,
          ].join(", ");

          return (
            <li
              key={r.category}
              tabIndex={0}
              aria-label={detail}
              className="group relative grid grid-cols-[6.5rem_1fr_7.5rem] items-center gap-3 rounded-lg px-1 py-1.5 outline-none hover:bg-stone-500/5 focus-visible:ring-2 focus-visible:ring-caramel-400"
            >
              <span className="truncate text-sm text-stone-700 dark:text-stone-300">{r.category}</span>
              <div className="relative h-6">
                <div className="absolute inset-y-0 left-0 w-px bg-stone-300 dark:bg-stone-700" />
                {r.cents > 0 && (
                  <div
                    className="absolute left-0 top-1 h-4 min-w-1 rounded-r-[4px] bg-[var(--bar)]"
                    style={{ width: `${width}%` }}
                  />
                )}
                {target !== null && (
                  <div
                    className="absolute inset-y-0 border-l-[1.5px] border-dashed border-stone-500 dark:border-stone-300"
                    style={{ left: `${target}%` }}
                  />
                )}
              </div>
              <div className="text-right leading-tight">
                <div className="text-sm tabular-nums text-stone-900 dark:text-stone-100">{formatMoney(r.cents)}</div>
                <Status row={r} />
              </div>
              <div
                role="tooltip"
                className="pointer-events-none absolute left-[7rem] top-full z-20 mt-1 hidden whitespace-nowrap rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs shadow-lg group-hover:block group-focus-visible:block dark:border-stone-700 dark:bg-stone-900"
              >
                <p className="font-medium text-stone-900 dark:text-stone-100">{r.category}</p>
                <p className="tabular-nums text-stone-600 dark:text-stone-400">
                  Spent {formatMoney(r.cents)} · {share.toFixed(1)}% of the month
                </p>
                <p className="tabular-nums text-stone-600 dark:text-stone-400">
                  Ideal {r.targetCents !== null ? formatMoney(r.targetCents) : "not set"}
                </p>
                <p className="text-stone-600 dark:text-stone-400">
                  {r.count} {r.count === 1 ? "expense" : "expenses"}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
