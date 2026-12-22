/** 5000 -> "5.000 KWD" (KWD has 3 decimals). Prices live in the AdPlan table. */
export function formatKwd(fils: number): string {
  return `${(fils / 1000).toFixed(3)} KWD`;
}

/** Review lifecycle of an advertiser's ad (Ad.status). */
export const AD_STATUS_LABEL: Record<string, string> = {
  unpaid: "Not paid yet",
  in_review: "Waiting for approval",
  live: "Live",
  rejected: "Not approved",
};

/** Payment state machine (Ad.paymentStatus): pending -> awaiting_payment -> paid | failed | expired. */
export const PAYMENT_STATUSES = ["pending", "awaiting_payment", "paid", "failed", "expired"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** States from which the customer may (re)start a payment. */
export const CAN_PAY: readonly string[] = ["pending", "failed", "expired", "awaiting_payment"];
