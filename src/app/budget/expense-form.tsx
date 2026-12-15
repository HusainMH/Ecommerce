"use client";

import { useActionState, useState } from "react";
import { CATEGORIES } from "@/lib/budget";
import { addExpense, type ExpenseFormState } from "./actions";
import { ReceiptField } from "./receipt-field";

const initialState: ExpenseFormState = { ok: false };

const field =
  "w-full rounded-lg border border-stone-300 bg-white/90 px-3 py-2 text-sm text-stone-900 outline-none focus:border-caramel-500 focus:ring-2 focus:ring-caramel-200 dark:border-stone-700 dark:bg-stone-900/90 dark:text-stone-100 dark:focus:ring-caramel-900";

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="mt-1 text-xs text-red-600 dark:text-red-400">{messages[0]}</p>;
}

export function ExpenseForm({ defaultDate }: { defaultDate: string }) {
  const [state, formAction, pending] = useActionState(addExpense, initialState);
  const [uploading, setUploading] = useState(false);

  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-3 sm:items-start">
      <div>
        <label htmlFor="amount" className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">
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
        <label htmlFor="category" className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">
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
        <label htmlFor="spentOn" className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">
          Date
        </label>
        <input id="spentOn" name="spentOn" type="date" required defaultValue={defaultDate} className={field} />
        <FieldError messages={state.errors?.spentOn} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="note" className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">
          What was it for?
        </label>
        <input id="note" name="note" type="text" maxLength={200} placeholder="e.g. Weekly groceries" className={field} />
        <FieldError messages={state.errors?.note} />
      </div>
      <div>
        {/* A new key after each saved expense clears the picked photo. */}
        <ReceiptField key={state.savedAt ?? 0} onBusyChange={setUploading} />
        <FieldError messages={state.errors?.receipt} />
      </div>
      <div className="sm:col-start-3">
        <button
          type="submit"
          disabled={pending || uploading}
          className="w-full rounded-lg bg-caramel-600 px-4 py-2 text-sm font-semibold text-white hover:bg-caramel-700 disabled:opacity-50"
        >
          {pending ? "Adding…" : "Add expense"}
        </button>
      </div>
    </form>
  );
}
