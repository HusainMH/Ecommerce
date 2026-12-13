import type { Metadata } from "next";
import { Suspense } from "react";
import { BudgetContent } from "./budget-content";
import { GreedyFace } from "./greedy-face";

export const metadata: Metadata = {
  title: "Budget Tracker",
  description: "Where your money goes: what you spent, how much, on what.",
};

function Loading() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]" aria-busy="true">
      <div className="space-y-4">
        <div className="h-12 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60" />
        <div className="h-28 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60" />
        <div className="h-64 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60" />
      </div>
      <div className="h-96 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60" />
    </div>
  );
}

export default function BudgetPage({ searchParams }: PageProps<"/budget">) {
  return (
    <div className="relative isolate flex-1 overflow-hidden bg-gradient-to-br from-emerald-50 via-amber-50 to-lime-50 dark:from-emerald-950 dark:via-zinc-950 dark:to-amber-950/40">
      {/* greedy-face backdrop */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <GreedyFace className="absolute -right-40 -top-24 h-[44rem] w-[44rem] rotate-12 opacity-[0.13] dark:opacity-[0.09]" />
        <GreedyFace className="absolute -bottom-32 -left-36 h-[30rem] w-[30rem] -rotate-12 opacity-[0.08] dark:opacity-[0.06]" />
      </div>

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <header className="mb-6 flex items-center gap-4">
          <GreedyFace className="h-14 w-14 shrink-0 drop-shadow-md" title="Greedy face" />
          <div>
            <h1 className="text-3xl font-black tracking-tight text-zinc-900 dark:text-zinc-50">Budget Tracker</h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Where your money goes: what you spent, how much, on what. Feed the face less.
            </p>
          </div>
        </header>
        <Suspense fallback={<Loading />}>
          <BudgetContent searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
