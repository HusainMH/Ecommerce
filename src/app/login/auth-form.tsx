"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createSupabaseBrowser } from "@/lib/supabase/client";

type Mode = "signin" | "signup" | "forgot";

const field =
  "w-full rounded-lg border border-stone-300 bg-white/90 px-3 py-2 text-sm text-stone-900 outline-none focus:border-caramel-500 focus:ring-2 focus:ring-caramel-200 dark:border-stone-700 dark:bg-stone-900/90 dark:text-stone-100 dark:focus:ring-caramel-900";

/** Friendlier wording for Supabase Auth errors. */
function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don't match. Try again or reset your password.";
  if (m.includes("email not confirmed")) return "Please confirm your email first. Check your inbox for the link.";
  if (m.includes("already registered")) return "There's already an account with that email. Sign in instead.";
  if (m.includes("not authorized")) return "We can't send email to that address yet. Ask the site owner to set up email sending.";
  if (m.includes("rate limit")) return "Too many emails were sent just now. Please wait a few minutes and try again.";
  if (m.includes("password")) return message;
  return "Something went wrong. Please try again.";
}

export function AuthForm({ next }: { next: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function switchTo(m: Mode) {
    setMode(m);
    setError(null);
    setNotice(null);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    const supabase = createSupabaseBrowser();
    const callback = (to: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(to)}`;

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) return setError(friendly(error.message));
        router.replace(next);
        router.refresh();
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: callback(next) },
        });
        if (error) return setError(friendly(error.message));
        if (data.session) {
          router.replace(next);
          router.refresh();
        } else {
          setNotice(`Almost done! We sent a confirmation link to ${email}. Open it to finish creating your account.`);
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: callback("/account/password") });
        if (error) return setError(friendly(error.message));
        setNotice(`If ${email} has an account, a link to set a new password is on its way.`);
      }
    } finally {
      setBusy(false);
    }
  }

  const title = { signin: "Sign in", signup: "Create your account", forgot: "Reset your password" }[mode];
  const button = { signin: "Sign in", signup: "Create account", forgot: "Send reset link" }[mode];

  return (
    <div>
      <h1 className="font-serif text-3xl font-semibold text-stone-900 dark:text-stone-50">{title}</h1>
      <p className="mt-1 mb-6 text-sm text-stone-600 dark:text-stone-400">
        {mode === "forgot"
          ? "Enter your email and we'll send you a link to choose a new password."
          : "Your budget, expenses and receipts are private to your account."}
      </p>

      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">Email</span>
          <input name="email" type="email" required autoComplete="email" className={field} />
        </label>
        {mode !== "forgot" && (
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">
              Password{mode === "signup" ? " (at least 8 characters)" : ""}
            </span>
            <input
              name="password"
              type="password"
              required
              minLength={mode === "signup" ? 8 : undefined}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              className={field}
            />
          </label>
        )}

        {error && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
        {notice && (
          <p aria-live="polite" className="rounded-lg bg-caramel-50 p-3 text-sm text-caramel-900 dark:bg-caramel-900/30 dark:text-caramel-100">
            ✓ {notice}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-caramel-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-caramel-700 disabled:opacity-50"
        >
          {busy ? "Please wait…" : button}
        </button>
      </form>

      <div className="mt-6 space-y-2 text-sm text-stone-600 dark:text-stone-400">
        {mode === "signin" && (
          <>
            <p>
              New here?{" "}
              <button type="button" onClick={() => switchTo("signup")} className="font-semibold text-caramel-700 hover:underline dark:text-caramel-300">
                Create an account
              </button>
            </p>
            <p>
              <button type="button" onClick={() => switchTo("forgot")} className="hover:underline">
                Forgot your password?
              </button>
            </p>
          </>
        )}
        {mode !== "signin" && (
          <p>
            Already have an account?{" "}
            <button type="button" onClick={() => switchTo("signin")} className="font-semibold text-caramel-700 hover:underline dark:text-caramel-300">
              Sign in
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
