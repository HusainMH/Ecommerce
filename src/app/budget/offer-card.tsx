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
    <article className="rounded-xl border border-zinc-200 bg-white/90 p-3 dark:border-zinc-800 dark:bg-zinc-900/80">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs text-zinc-500">
            {offer.merchant} · {offer.category}
          </p>
          <h4 className={`font-semibold text-zinc-900 dark:text-zinc-100 ${compact ? "text-sm" : "text-sm"}`}>
            {offer.url ? (
              <a href={offer.url} target="_blank" rel="noopener noreferrer sponsored" className="hover:underline">
                {offer.title}
              </a>
            ) : (
              offer.title
            )}
          </h4>
        </div>
        <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-400/20 dark:text-amber-200">
          {offer.discount}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {offer.code && (
          <button
            type="button"
            onClick={copy}
            className="rounded-md border border-dashed border-emerald-500 px-2 py-0.5 font-mono text-xs text-emerald-800 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950"
            aria-label={`Copy code ${offer.code}`}
          >
            {copied ? "Copied ✓" : offer.code}
          </button>
        )}
        {offer.expiresOn && <span className="text-xs text-zinc-500">Ends {offer.expiresOn}</span>}
        {offer.isSample && (
          <span className="ml-auto text-[10px] uppercase tracking-wide text-zinc-400">Sample offer</span>
        )}
      </div>
    </article>
  );
}
