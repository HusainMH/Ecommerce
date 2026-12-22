"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { CATEGORIES, expenseInput } from "@/lib/budget";
import { requireUser } from "@/lib/auth";
import { RECEIPTS_BUCKET, isOwnReceiptPath } from "@/lib/receipts";
import { createSupabaseServer } from "@/lib/supabase/server";

export type ExpenseFormState = {
  ok: boolean;
  savedAt?: number;
  errors?: Partial<Record<"amount" | "category" | "note" | "spentOn" | "receipt", string[]>>;
};

export async function addExpense(
  _prev: ExpenseFormState,
  formData: FormData,
): Promise<ExpenseFormState> {
  const user = await requireUser();
  const parsed = expenseInput.safeParse({
    amount: formData.get("amount"),
    category: formData.get("category"),
    note: formData.get("note") ?? undefined,
    spentOn: formData.get("spentOn"),
  });

  if (!parsed.success) {
    return { ok: false, errors: z.flattenError(parsed.error).fieldErrors };
  }

  // Optional receipt: must be a file in this user's own folder of the private receipts bucket.
  const receiptRaw = String(formData.get("receiptPath") ?? "").trim();
  if (receiptRaw && !isOwnReceiptPath(receiptRaw, user.id)) {
    return { ok: false, errors: { receipt: ["That receipt photo isn't valid. Please upload it again."] } };
  }

  const { amount, category, note, spentOn } = parsed.data;
  await db.expense.create({
    data: {
      userId: user.id,
      amountCents: Math.round(amount * 100),
      category,
      note,
      receiptPath: receiptRaw || null,
      spentOn: new Date(`${spentOn}T00:00:00.000Z`),
    },
  });

  refresh();
  return { ok: true, savedAt: Date.now() };
}

export type BudgetFormState = { ok: boolean; message?: string };

export async function saveBudgetTargets(
  _prev: BudgetFormState,
  formData: FormData,
): Promise<BudgetFormState> {
  const user = await requireUser();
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
        ? db.budgetTarget.deleteMany({ where: { userId: user.id, category } })
        : db.budgetTarget.upsert({
            where: { userId_category: { userId: user.id, category } },
            create: { userId: user.id, category, monthlyCents: cents },
            update: { monthlyCents: cents },
          }),
    ),
  );

  refresh();
  return { ok: true, message: "Ideal budget saved." };
}

export async function deleteExpense(id: string) {
  const user = await requireUser();
  // Only deletes the expense if it belongs to the signed-in user.
  const expense = await db.expense.findFirst({ where: { id, userId: user.id }, select: { receiptPath: true } });
  if (!expense) return;
  await db.expense.delete({ where: { id } });
  // Remove its receipt photo too, with the user's own sign-in (they may only delete their own files).
  if (expense.receiptPath) {
    const supabase = await createSupabaseServer();
    await supabase.storage.from(RECEIPTS_BUCKET).remove([expense.receiptPath]);
  }
  refresh();
}
