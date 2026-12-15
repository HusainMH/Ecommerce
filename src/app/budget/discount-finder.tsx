"use client";

import { useMemo, useState } from "react";
import { CATEGORIES } from "@/lib/budget";
import { OfferCard, type OfferView } from "./offer-card";

const SUGGESTED = "For you";
const ALL = "All";

export function DiscountFinder({
  offers,
  suggestedCategories,
}: {
  offers: OfferView[];
  /** Categories where the user is over budget or spends the most, most urgent first. */
  suggestedCategories: string[];
}) {
  const hasSuggestions = suggestedCategories.length > 0;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(hasSuggestions ? SUGGESTED : ALL);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = offers;
    if (filter === SUGGESTED) {
      const rank = new Map(suggestedCategories.map((c, i) => [c, i]));
      list = list
        .filter((o) => rank.has(o.category))
        .sort((a, b) => rank.get(a.category)! - rank.get(b.category)!);
    } else if (filter !== ALL) {
      list = list.filter((o) => o.category === filter);
    }
    if (q) {
      list = list.filter((o) =>
        [o.title, o.merchant, o.category, o.discount].some((s) => s.toLowerCase().includes(q)),
      );
    }
    return list;
  }, [offers, query, filter, suggestedCategories]);

  const chips = [...(hasSuggestions ? [SUGGESTED] : []), ALL, ...CATEGORIES];
  const anySample = offers.some((o) => o.isSample);

  return (
    <section aria-label="Discount finder" className="rounded-2xl border border-stone-200 bg-white/80 p-4 backdrop-blur dark:border-stone-800 dark:bg-stone-900/70">
      <h3 className="font-serif text-base font-semibold text-stone-900 dark:text-stone-100">Discount finder</h3>
      <p className="mb-3 text-xs text-stone-500">
        {hasSuggestions
          ? `Deals where your money goes most: ${suggestedCategories.slice(0, 3).join(", ")}.`
          : "Search deals by shop, category or keyword."}
      </p>

      <label className="sr-only" htmlFor="deal-search">
        Search deals
      </label>
      <input
        id="deal-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search deals, e.g. groceries, 20%…"
        className="mb-3 w-full rounded-lg border border-stone-300 bg-white/90 px-3 py-2 text-sm text-stone-900 outline-none focus:border-caramel-500 focus:ring-2 focus:ring-caramel-200 dark:border-stone-700 dark:bg-stone-900/90 dark:text-stone-100 dark:focus:ring-caramel-900"
      />

      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter deals by category">
        {chips.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setFilter(c)}
            aria-pressed={filter === c}
            className={`rounded-full border px-2.5 py-0.5 text-xs transition-colors ${
              filter === c
                ? "border-caramel-600 bg-caramel-600 text-white"
                : "border-stone-300 text-stone-700 hover:border-caramel-500 dark:border-stone-700 dark:text-stone-300"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <p className="mb-2 text-xs text-stone-500" aria-live="polite">
        {results.length} {results.length === 1 ? "deal" : "deals"} found
      </p>
      <div className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
        {results.length ? (
          results.map((o) => <OfferCard key={o.id} offer={o} />)
        ) : (
          <p className="py-6 text-center text-sm text-stone-500">No deals match. Try another word or category.</p>
        )}
      </div>
      {anySample && (
        <p className="mt-3 text-[11px] text-stone-400">
          Showing sample offers from made-up shops. Connect a real deals feed to replace them.
        </p>
      )}
    </section>
  );
}
