"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { CATEGORIES, expenseInput } from "@/lib/budget";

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

export type BudgetFormState = { ok: boolean; message?: string };

export async function saveBudgetTargets(
  _prev: BudgetFormState,
  formData: FormData,
): Promise<BudgetFormState> {
  const updates: { category: string; cents: number | null }[] = [];

  for (const category of CATEGORIES) {
    const raw = String(formData.get(`target:${category}`) ?? "").trim();
    if (raw === "") {
      updates.push({ category, cents: null });
      continue;
    }
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || value > 10_000_000) {
      return { ok: false, message: `Check the amount for ${category}.` };
    }
    updates.push({ category, cents: value === 0 ? null : Math.round(value * 100) });
  }

  await db.$transaction(
    updates.map(({ category, cents }) =>
      cents === null
        ? db.budgetTarget.deleteMany({ where: { category } })
        : db.budgetTarget.upsert({
            where: { category },
            create: { category, monthlyCents: cents },
            update: { monthlyCents: cents },
          }),
    ),
  );

  refresh();
  return { ok: true, message: "Ideal budget saved." };
}

export async function deleteExpense(id: string) {
  await db.expense.deleteMany({ where: { id } });
  refresh();
}
