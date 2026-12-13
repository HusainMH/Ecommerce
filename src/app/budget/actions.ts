"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { expenseInput } from "@/lib/budget";

export type ExpenseFormState = {
  ok: boolean;
  errors?: Partial<Record<"amount" | "category" | "note" | "spentOn", string[]>>;
};

export async function addExpense(
  _prev: ExpenseFormState,
  formData: FormData,
): Promise<ExpenseFormState> {
  const parsed = expenseInput.safeParse({
    amount: formData.get("amount"),
    category: formData.get("category"),
    note: formData.get("note") ?? undefined,
    spentOn: formData.get("spentOn"),
  });

  if (!parsed.success) {
    return { ok: false, errors: z.flattenError(parsed.error).fieldErrors };
  }

  const { amount, category, note, spentOn } = parsed.data;
  await db.expense.create({
    data: {
      amountCents: Math.round(amount * 100),
      category,
      note,
      spentOn: new Date(`${spentOn}T00:00:00.000Z`),
    },
  });

  refresh();
  return { ok: true };
}

export async function deleteExpense(id: string) {
  await db.expense.deleteMany({ where: { id } });
  refresh();
}
