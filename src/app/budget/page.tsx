import type { Metadata } from "next";
import { Suspense } from "react";
import { BudgetContent } from "./budget-content";

export const metadata: Metadata = {
  title: "Budget Tracker",
  description: "Where your money goes: what you spent, how much, on what.",
};

function Loading() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="h-8 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
      <div className="h-24 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
      <div className="h-48 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
    </div>
  );
}

export default function BudgetPage({ searchParams }: PageProps<"/budget">) {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">Budget Tracker</h1>
        <p className="mt-1 text-sm text-zinc-500">Where your money goes: what you spent, how much, on what.</p>
      </header>
      <Suspense fallback={<Loading />}>
        <BudgetContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
