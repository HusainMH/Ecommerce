"use client";

import { useActionState } from "react";
import { CATEGORIES } from "@/lib/budget";
import { addExpense, type ExpenseFormState } from "./actions";

const initialState: ExpenseFormState = { ok: false };

const field =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:ring-zinc-800";

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="mt-1 text-xs text-red-600 dark:text-red-400">{messages[0]}</p>;
}

export function ExpenseForm({ defaultDate }: { defaultDate: string }) {
  const [state, formAction, pending] = useActionState(addExpense, initialState);

  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-[8rem_10rem_1fr_9rem_auto] sm:items-start">
      <div>
        <label htmlFor="amount" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Amount
        </label>
        <input
          id="amount"
          name="amount"
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0.01"
          required
          placeholder="0.00"
          className={field}
        />
        <FieldError messages={state.errors?.amount} />
      </div>
      <div>
        <label htmlFor="category" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Category
        </label>
        <select id="category" name="category" required defaultValue="" className={field}>
          <option value="" disabled>
            Choose…
          </option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <FieldError messages={state.errors?.category} />
      </div>
      <div>
        <label htmlFor="note" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
          What was it for?
        </label>
        <input id="note" name="note" type="text" maxLength={200} placeholder="e.g. Weekly groceries" className={field} />
        <FieldError messages={state.errors?.note} />
      </div>
      <div>
        <label htmlFor="spentOn" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Date
        </label>
        <input id="spentOn" name="spentOn" type="date" required defaultValue={defaultDate} className={field} />
        <FieldError messages={state.errors?.spentOn} />
      </div>
      <div className="sm:pt-5">
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {pending ? "Adding…" : "Add expense"}
        </button>
      </div>
    </form>
  );
}
