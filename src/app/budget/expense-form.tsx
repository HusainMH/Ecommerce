"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { suggestCategory } from "@/lib/ai-category";
import { CATEGORIES } from "@/lib/budget";
import { addExpense, type ExpenseFormState } from "./actions";
import { ReceiptField } from "./receipt-field";

const initialState: ExpenseFormState = { ok: false };

const field =
  "w-full rounded-lg border border-stone-300 bg-white/90 px-3 py-2 text-sm text-stone-900 outline-none focus:border-caramel-500 focus:ring-2 focus:ring-caramel-200 dark:border-stone-700 dark:bg-stone-900/90 dark:text-stone-100 dark:focus:ring-caramel-900";
const labelClass = "mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400";

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="mt-1 text-xs text-red-600 dark:text-red-400">{messages[0]}</p>;
}

export function ExpenseForm({ defaultDate }: { defaultDate: string }) {
  const [state, formAction, pending] = useActionState(addExpense, initialState);
  // A new key after each saved expense starts a fresh, empty form.
  return (
    <ExpenseFields
      key={state.savedAt ?? 0}
      defaultDate={defaultDate}
      state={state}
      formAction={formAction}
      pending={pending}
    />
  );
}

type AiStatus =
  | { kind: "idle" }
  | { kind: "thinking" }
  | { kind: "failed"; message: string };

function ExpenseFields({
  defaultDate,
  state,
  formAction,
  pending,
}: {
  defaultDate: string;
  state: ExpenseFormState;
  formAction: (fd: FormData) => void;
  pending: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState(""); // "" = let the AI choose
  const [ai, setAi] = useState<AiStatus>({ kind: "idle" });
  const [aiPicked, setAiPicked] = useState(false);
  const categoryRef = useRef<HTMLSelectElement>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);

    if (!category) {
      const description = String(fd.get("note") ?? "").trim();
      if (!description) {
        setAi({ kind: "failed", message: "Write what it was for so the AI can pick a category, or choose one yourself." });
        return;
      }
      setAi({ kind: "thinking" });
      const suggestion = await suggestCategory(description);
      if (!suggestion) {
        setAi({
          kind: "failed",
          message: "The AI couldn't pick a category right now. Please choose one and press Add expense again.",
        });
        categoryRef.current?.focus();
        return;
      }
      setCategory(suggestion);
      setAiPicked(true);
      setAi({ kind: "idle" });
      fd.set("category", suggestion);
    }

    startTransition(() => formAction(fd));
  }

  const thinking = ai.kind === "thinking";

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-3 sm:items-start">
      <div>
        <label htmlFor="amount" className={labelClass}>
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
        <label htmlFor="category" className={labelClass}>
          Category
        </label>
        <select
          ref={categoryRef}
          id="category"
          name="category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setAiPicked(false);
            setAi({ kind: "idle" });
          }}
          className={field}
        >
          <option value="">✨ Let AI choose</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <FieldError messages={state.errors?.category} />
        {aiPicked && category && <p className="mt-1 text-xs text-caramel-700 dark:text-caramel-300">✨ Picked by AI</p>}
      </div>
      <div>
        <label htmlFor="spentOn" className={labelClass}>
          Date
        </label>
        <input id="spentOn" name="spentOn" type="date" required defaultValue={defaultDate} className={field} />
        <FieldError messages={state.errors?.spentOn} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="note" className={labelClass}>
          What was it for?
        </label>
        <input
          id="note"
          name="note"
          type="text"
          maxLength={200}
          placeholder="e.g. Uber to the airport"
          className={field}
        />
        <FieldError messages={state.errors?.note} />
      </div>
      <div>
        <ReceiptField onBusyChange={setUploading} />
        <FieldError messages={state.errors?.receipt} />
      </div>

      <div className="sm:col-span-2" aria-live="polite">
        {thinking && (
          <p className="flex items-center gap-2 text-sm text-stone-600 dark:text-stone-300">
            <span className="inline-block animate-bounce text-2xl" role="img" aria-label="Thinking face">
              🤔
            </span>
            Thinking of a category…
          </p>
        )}
        {ai.kind === "failed" && <p className="text-sm text-red-600 dark:text-red-400">{ai.message}</p>}
      </div>
      <div className="sm:col-start-3">
        <button
          type="submit"
          disabled={pending || uploading || thinking}
          className="w-full rounded-lg bg-caramel-600 px-4 py-2 text-sm font-semibold text-white hover:bg-caramel-700 disabled:opacity-50"
        >
          {thinking ? "Thinking…" : pending ? "Adding…" : "Add expense"}
        </button>
      </div>
    </form>
  );
}
