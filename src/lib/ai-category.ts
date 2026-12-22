import { CATEGORIES, type Category } from "./budget";
import { createSupabaseBrowser } from "./supabase/client";

/**
 * Asks our Supabase edge function ("categorize") for the most likely category.
 * The browser only ever talks to the edge function; the OpenRouter key stays in Supabase Secrets.
 * Returns null if the AI can't answer, so the form can fall back to a manual choice.
 */
export async function suggestCategory(description: string): Promise<Category | null> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key || !description.trim()) return null;
  try {
    // The function only answers signed-in users, so send this user's sign-in token.
    const { data } = await createSupabaseBrowser().auth.getSession();
    const token = data.session?.access_token;
    if (!token) return null;
    const res = await fetch(`${base}/functions/v1/categorize`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ description }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return null;
    const { category } = (await res.json()) as { category?: string };
    return (CATEGORIES as readonly string[]).includes(category ?? "") ? (category as Category) : null;
  } catch {
    return null;
  }
}
