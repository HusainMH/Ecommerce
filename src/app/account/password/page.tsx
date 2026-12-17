import type { Metadata } from "next";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "New password · Budget Tracker" };

export default function NewPasswordPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-[#fbf8f3] p-6 shadow-sm sm:p-8 dark:border-stone-800 dark:bg-stone-900">
        <h1 className="font-serif text-3xl font-semibold text-stone-900 dark:text-stone-50">Choose a new password</h1>
        <p className="mt-1 mb-6 text-sm text-stone-600 dark:text-stone-400">At least 8 characters.</p>
        <PasswordForm />
      </div>
    </main>
  );
}
