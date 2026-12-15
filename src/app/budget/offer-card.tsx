"use client";

import { useState } from "react";

export type OfferView = {
  id: string;
  title: string;
  merchant: string;
  category: string;
  discount: string;
  code: string | null;
  url: string | null;
  isSample: boolean;
  expiresOn: string | null;
};

export function OfferCard({ offer, compact = false }: { offer: OfferView; compact?: boolean }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!offer.code) return;
    try {
      await navigator.clipboard.writeText(offer.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked; the code is still visible to copy by hand.
    }
  }

  return (
    <article className="rounded-xl border border-stone-200 bg-white/90 p-3 dark:border-stone-800 dark:bg-stone-900/80">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs text-stone-500">
            {offer.merchant} · {offer.category}
          </p>
          <h4 className={`font-semibold text-stone-900 dark:text-stone-100 ${compact ? "text-sm" : "text-sm"}`}>
            {offer.url ? (
              <a href={offer.url} target="_blank" rel="noopener noreferrer sponsored" className="hover:underline">
                {offer.title}
              </a>
            ) : (
              offer.title
            )}
          </h4>
        </div>
        <span className="shrink-0 rounded-full bg-caramel-100 px-2 py-0.5 text-xs font-bold text-caramel-900 dark:bg-caramel-400/20 dark:text-caramel-200">
          {offer.discount}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {offer.code && (
          <button
            type="button"
            onClick={copy}
            className="rounded-md border border-dashed border-caramel-500 px-2 py-0.5 font-mono text-xs text-caramel-800 hover:bg-caramel-50 dark:text-caramel-300 dark:hover:bg-caramel-950"
            aria-label={`Copy code ${offer.code}`}
          >
            {copied ? "Copied ✓" : offer.code}
          </button>
        )}
        {offer.expiresOn && <span className="text-xs text-stone-500">Ends {offer.expiresOn}</span>}
        {offer.isSample && (
          <span className="ml-auto text-[10px] uppercase tracking-wide text-stone-400">Sample offer</span>
        )}
      </div>
    </article>
  );
}
