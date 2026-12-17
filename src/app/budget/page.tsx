import type { Metadata } from "next";
import { Suspense } from "react";
import { BudgetContent } from "./budget-content";
import { GreedyFace } from "./greedy-face";
import { UserMenu } from "./user-menu";

export const metadata: Metadata = {
  title: "Budget Tracker",
  description: "Where your money goes: what you spent, how much, on what.",
};

function Loading() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]" aria-busy="true">
      <div className="space-y-4">
        <div className="h-12 animate-pulse rounded-2xl bg-stone-300/40 dark:bg-stone-800/60" />
        <div className="h-28 animate-pulse rounded-2xl bg-stone-300/40 dark:bg-stone-800/60" />
        <div className="h-64 animate-pulse rounded-2xl bg-stone-300/40 dark:bg-stone-800/60" />
      </div>
      <div className="h-96 animate-pulse rounded-2xl bg-stone-300/40 dark:bg-stone-800/60" />
    </div>
  );
}

/** A theme photo from public/theme. If the file is missing, the warm sand tile shows instead. */
function ThemePhoto({ src, label, className }: { src: string; label: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`bg-caramel-200 bg-cover bg-center dark:bg-caramel-900 ${className ?? ""}`}
      style={{ backgroundImage: `url(${src})` }}
    />
  );
}

export default function BudgetPage({ searchParams }: PageProps<"/budget">) {
  return (
    <div className="flex-1 bg-[radial-gradient(ellipse_at_top_left,_#efe4d3,_transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top_left,_#2b1f17,_transparent_60%)]">
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <header className="mb-8 overflow-hidden rounded-3xl border border-stone-200 bg-[#fbf8f3] shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="grid md:grid-cols-[1.1fr_1fr]">
            <div className="flex flex-col justify-between gap-8 p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <GreedyFace className="h-10 w-10 shrink-0 drop-shadow" title="Greedy face logo" />
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-caramel-700 dark:text-caramel-300">
                  Spend · Save · Travel
                </span>
                <div className="ml-auto">
                  <Suspense fallback={null}>
                    <UserMenu />
                  </Suspense>
                </div>
              </div>
              <div>
                <h1 className="font-serif text-4xl font-semibold leading-tight tracking-tight text-stone-900 sm:text-5xl dark:text-stone-50">
                  Budget Tracker
                </h1>
                <p className="mt-3 max-w-md text-base text-stone-600 dark:text-stone-400">
                  Where your money goes: what you spent, how much, on what. Keep the everyday in check, and save for
                  the trip and the wardrobe.
                </p>
              </div>
            </div>
            <div className="grid h-56 grid-cols-2 gap-1 md:h-auto md:min-h-72">
              <ThemePhoto src="/theme/travel.jpg" label="Coffee cup on a suitcase at the airport" />
              <ThemePhoto src="/theme/style.jpg" label="Caramel trousers and a striped shirt" />
            </div>
          </div>
        </header>

        <Suspense fallback={<Loading />}>
          <BudgetContent searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
