import { createBrowserClient } from "@supabase/ssr";

/** Supabase client for the browser. It shares the sign-in session (cookies) with the server. */
export function createSupabaseBrowser() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
