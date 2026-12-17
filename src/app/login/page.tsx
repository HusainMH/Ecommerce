import type { Metadata } from "next";
import { Suspense } from "react";
import { GreedyFace } from "../budget/greedy-face";
import { AuthForm } from "./auth-form";

export const metadata: Metadata = { title: "Sign in · Budget Tracker" };

/** Only allow redirects back into this site after signing in. */
function safeNext(value: string | string[] | undefined): string {
  const v = Array.isArray(value) ? value[0] : value;
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/budget";
}

async function Form({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  const failed = sp.error === "link";
  return (
    <>
      {failed && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
          That link didn&apos;t work or has expired. Please try again.
        </p>
      )}
      <AuthForm next={safeNext(sp.next)} />
    </>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex flex-1 items-center justify-center bg-[radial-gradient(ellipse_at_top_left,_#efe4d3,_transparent_60%)] px-4 py-12 dark:bg-[radial-gradient(ellipse_at_top_left,_#2b1f17,_transparent_60%)]">
      <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-[#fbf8f3] p-6 shadow-sm sm:p-8 dark:border-stone-800 dark:bg-stone-900">
        <div className="mb-6 flex items-center gap-3">
          <GreedyFace className="h-10 w-10 drop-shadow" title="Budget Tracker logo" />
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-caramel-700 dark:text-caramel-300">
            Budget Tracker
          </span>
        </div>
        <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-stone-200/50 dark:bg-stone-800/50" />}>
          <Form searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
