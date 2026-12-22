import Link from "next/link";
import { adsAdminEnabled, type AdView } from "@/lib/ads";
import { AdCarousel } from "./ad-carousel";
import { OfferCard, type OfferView } from "./offer-card";

/** Sponsored space: the uploaded ad slideshow, or featured offers until ads are uploaded. */
export function AdSlot({ ads, offers }: { ads: AdView[]; offers: OfferView[] }) {
  return (
    <section
      aria-label="Sponsored"
      className="rounded-2xl border border-caramel-200/80 bg-caramel-50/85 p-4 shadow-sm backdrop-blur dark:border-caramel-800/50 dark:bg-stone-900/75"
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-serif text-base font-semibold text-stone-900 dark:text-stone-100">Offers for you</h3>
        <div className="flex items-center gap-2">
          <Link href="/advertise" className="text-xs font-medium text-caramel-700 hover:underline dark:text-caramel-300">
            Advertise
          </Link>
          {adsAdminEnabled && (
            <Link href="/budget/ads" className="text-xs font-medium text-caramel-700 hover:underline dark:text-caramel-300">
              Manage ads
            </Link>
          )}
          <span className="rounded bg-caramel-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-caramel-900 dark:bg-caramel-900/50 dark:text-caramel-200">
            Sponsored
          </span>
        </div>
      </div>

      {ads.length ? (
        <AdCarousel ads={ads} canManage={adsAdminEnabled} />
      ) : (
        <div className="space-y-2">
          {offers.map((o) => (
            <OfferCard key={o.id} offer={o} compact />
          ))}
          <Link
            href="/advertise"
            className="flex h-24 flex-col items-center justify-center rounded-xl border-2 border-dashed border-caramel-300 text-center hover:bg-caramel-100/60 dark:border-caramel-700/60 dark:hover:bg-caramel-900/20"
          >
            <p className="text-sm font-semibold text-caramel-900 dark:text-caramel-200">Your ad here</p>
            <p className="text-xs text-caramel-800/80 dark:text-caramel-200/70">Images or videos, shown as a slideshow</p>
          </Link>
        </div>
      )}
    </section>
  );
}
