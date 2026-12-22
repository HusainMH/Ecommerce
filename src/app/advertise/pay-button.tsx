"use client";

import { useRef, useState } from "react";
import { initiatePayment } from "@/lib/pay";

/**
 * Pay Now: sends only the ad id to the initiate-payment edge function, then goes to Tap's page.
 * Disabled from the first click until the browser leaves, so a double tap can't start two payments
 * (the edge function guards against duplicates too).
 */
export function PayButton({ adId, label = "Pay now", className }: { adId: string; label?: string; className?: string }) {
  const started = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    if (started.current) return;
    started.current = true;
    setBusy(true);
    setError(null);
    const result = await initiatePayment(adId);
    if ("url" in result) {
      window.location.assign(result.url); // stay disabled while the browser leaves
      return;
    }
    started.current = false;
    setBusy(false);
    setError(result.error);
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={pay}
        disabled={busy}
        className={
          className ??
          "rounded-md bg-caramel-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-caramel-800 disabled:opacity-60"
        }
      >
        {busy ? "Opening payment page…" : label}
      </button>
      {error && (
        <span role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
    </span>
  );
}
