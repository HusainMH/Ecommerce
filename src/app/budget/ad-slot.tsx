import { OfferCard, type OfferView } from "./offer-card";

/** Sponsored space: featured offers, plus an open slot for advertisers. */
export function AdSlot({ offers }: { offers: OfferView[] }) {
  return (
    <section aria-label="Sponsored offers" className="rounded-2xl border border-amber-300/70 bg-amber-50/80 p-4 backdrop-blur dark:border-amber-500/30 dark:bg-amber-950/30">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-amber-950 dark:text-amber-100">Offers for you</h3>
        <span className="rounded bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
          Sponsored
        </span>
      </div>
      <div className="space-y-2">
        {offers.map((o) => (
          <OfferCard key={o.id} offer={o} compact />
        ))}
        <div className="flex h-24 flex-col items-center justify-center rounded-xl border-2 border-dashed border-amber-300 text-center dark:border-amber-500/40">
          <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">Your ad here</p>
          <p className="text-xs text-amber-800/80 dark:text-amber-200/70">300 × 100 sponsored slot</p>
        </div>
      </div>
    </section>
  );
}
