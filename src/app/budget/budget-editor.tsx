"use client";

import { useActionState } from "react";
import { CATEGORIES } from "@/lib/budget";
import { saveBudgetTargets, type BudgetFormState } from "./actions";

const initialState: BudgetFormState = { ok: false };

export function BudgetEditor({
  targets,
  open,
}: {
  targets: Record<string, number>;
  open: boolean;
}) {
  const [state, formAction, pending] = useActionState(saveBudgetTargets, initialState);
  const total = Object.values(targets).reduce((a, b) => a + b, 0);

  return (
    <details open={open} className="group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
        <span>Set your ideal monthly budget</span>
        <span className="text-xs font-normal text-zinc-500 group-open:hidden">
          {total > 0 ? "Edit" : "Not set yet"} ▾
        </span>
      </summary>
      <form action={formAction} className="mt-4">
        <p className="mb-3 text-xs text-zinc-500">
          How much you&apos;d like to spend in each category every month. Leave a box empty to skip it.
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {CATEGORIES.map((c) => (
            <label key={c} className="block">
              <span className="mb-1 block truncate text-xs font-medium text-zinc-600 dark:text-zinc-400">{c}</span>
              <input
                name={`target:${c}`}
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                placeholder="—"
                defaultValue={targets[c] !== undefined ? targets[c] / 100 : ""}
                className="w-full rounded-lg border border-zinc-300 bg-white/90 px-2.5 py-1.5 text-sm tabular-nums text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900/90 dark:text-zinc-100 dark:focus:ring-emerald-900"
              />
            </label>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {pending ? "Saving…" : "Save ideal budget"}
          </button>
          {state.message && (
            <p aria-live="polite" className={`text-sm ${state.ok ? "text-zinc-600 dark:text-zinc-400" : "text-red-600 dark:text-red-400"}`}>
              {state.ok ? "✓ " : ""}
              {state.message}
            </p>
          )}
        </div>
      </form>
    </details>
  );
}
