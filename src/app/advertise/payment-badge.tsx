/** Colour-coded payment state: gray pending, blue awaiting, green paid, red failed, orange expired. */
const STYLE: Record<string, { label: string; className: string; icon: string }> = {
  pending: { label: "Pending", icon: "○", className: "bg-stone-200 text-stone-800 dark:bg-stone-700 dark:text-stone-100" },
  awaiting_payment: { label: "Awaiting payment", icon: "◔", className: "bg-sky-100 text-sky-900 dark:bg-sky-900/60 dark:text-sky-100" },
  paid: { label: "Paid", icon: "✓", className: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-100" },
  failed: { label: "Failed", icon: "✕", className: "bg-red-100 text-red-900 dark:bg-red-900/60 dark:text-red-100" },
  expired: { label: "Expired", icon: "⌛", className: "bg-orange-100 text-orange-900 dark:bg-orange-900/60 dark:text-orange-100" },
};

export function PaymentBadge({ status }: { status: string }) {
  const s = STYLE[status] ?? STYLE.pending;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.className}`}>
      <span aria-hidden>{s.icon}</span>
      {s.label}
    </span>
  );
}
