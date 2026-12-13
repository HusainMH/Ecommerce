import { formatMoney } from "@/lib/budget";

export type CategoryTotal = { category: string; cents: number; count: number };

/** Horizontal bars, one hue, sorted largest first. Value at the bar tip; share and count on hover. */
export function CategoryChart({ data, total }: { data: CategoryTotal[]; total: number }) {
  const max = Math.max(...data.map((d) => d.cents));

  return (
    <ul className="space-y-2" aria-label="Spending by category">
      {data.map((d) => {
        const share = total > 0 ? (d.cents / total) * 100 : 0;
        const width = max > 0 ? (d.cents / max) * 100 : 0;
        const detail = `${d.category}: ${formatMoney(d.cents)}, ${share.toFixed(1)}% of the month, ${d.count} ${d.count === 1 ? "expense" : "expenses"}`;
        return (
          <li
            key={d.category}
            tabIndex={0}
            aria-label={detail}
            className="group relative grid grid-cols-[7.5rem_1fr] items-center gap-3 rounded-md py-1 outline-none focus-visible:ring-2 focus-visible:ring-zinc-300"
          >
            <span className="truncate text-sm text-zinc-700 dark:text-zinc-300">{d.category}</span>
            <div className="flex items-center gap-2">
              <div
                className="h-4 min-w-1 rounded-r-[4px] bg-[var(--bar)] transition-opacity group-hover:opacity-80"
                style={{ width: `calc(${width}% * 0.78)` }}
              />
              <span className="shrink-0 text-sm tabular-nums text-zinc-900 dark:text-zinc-100">
                {formatMoney(d.cents)}
              </span>
            </div>
            <div
              role="tooltip"
              className="pointer-events-none absolute left-[7.5rem] top-full z-10 mt-1 hidden whitespace-nowrap rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs shadow-md group-hover:block group-focus-visible:block dark:border-zinc-700 dark:bg-zinc-900"
            >
              <p className="font-medium text-zinc-900 dark:text-zinc-100">{d.category}</p>
              <p className="tabular-nums text-zinc-600 dark:text-zinc-400">
                {formatMoney(d.cents)} · {share.toFixed(1)}% of the month
              </p>
              <p className="text-zinc-600 dark:text-zinc-400">
                {d.count} {d.count === 1 ? "expense" : "expenses"}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
