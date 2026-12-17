import { getCurrentUser } from "@/lib/auth";
import { signOut } from "../auth/actions";

/** "Signed in as …" with a sign-out button. Reads the session, so it renders inside <Suspense>. */
export async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
      <span className="hidden max-w-[14rem] truncate sm:inline" title={user.email ?? undefined}>
        {user.email}
      </span>
      <form action={signOut}>
        <button className="rounded-full border border-stone-300 px-3 py-1 font-semibold text-stone-700 hover:border-caramel-500 hover:text-caramel-700 dark:border-stone-700 dark:text-stone-300">
          Sign out
        </button>
      </form>
    </div>
  );
}
