import { z } from "zod";

export const CURRENCY = "USD";

/** Must match the categories the "categorize" edge function can return. */
export const CATEGORIES = ["Food", "Transport", "Bills", "Entertainment", "Health", "Shopping", "Other"] as const;

export type Category = (typeof CATEGORIES)[number];

const moneyFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: CURRENCY,
});

export function formatMoney(cents: number) {
  return moneyFormat.format(cents / 100);
}

/** A month as "YYYY-MM". */
export type MonthKey = string;

export function monthKey(date: Date): MonthKey {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function parseMonth(value: unknown): { year: number; month: number } | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]) };
}

/** UTC range [start, end) covering the month. Dates are stored as UTC midnight. */
export function monthRange(year: number, month: number) {
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
  };
}

export function shiftMonth(year: number, month: number, by: number): MonthKey {
  const d = new Date(Date.UTC(year, month - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(year: number, month: number) {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function dayLabel(date: Date) {
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export const expenseInput = z.object({
  amount: z.coerce
    .number({ error: "Enter an amount" })
    .positive("Amount must be more than 0")
    .max(10_000_000, "That amount is too large"),
  category: z.enum(CATEGORIES, { error: "Pick a category" }),
  note: z
    .string()
    .trim()
    .max(200, "Keep the note under 200 characters")
    .optional()
    .transform((v) => (v ? v : undefined)),
  spentOn: z.iso.date({ error: "Pick a date" }),
});
