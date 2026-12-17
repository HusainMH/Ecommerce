"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createSupabaseBrowser } from "@/lib/supabase/client";

export function PasswordForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password") ?? "");
    if (password !== String(fd.get("confirm") ?? "")) return setError("The two passwords don't match.");
    setBusy(true);
    setError(null);
    const { error } = await createSupabaseBrowser().auth.updateUser({ password });
    setBusy(false);
    if (error) {
      return setError(
        error.message.toLowerCase().includes("session")
          ? "This page needs the link from your reset email. Please request a new one."
          : error.message,
      );
    }
    router.replace("/budget");
    router.refresh();
  }

  const field =
    "w-full rounded-lg border border-stone-300 bg-white/90 px-3 py-2 text-sm text-stone-900 outline-none focus:border-caramel-500 focus:ring-2 focus:ring-caramel-200 dark:border-stone-700 dark:bg-stone-900/90 dark:text-stone-100";

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">New password</span>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className={field} />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">Type it again</span>
        <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={field} />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-lg bg-caramel-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-caramel-700 disabled:opacity-50"
      >
        {busy ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}
