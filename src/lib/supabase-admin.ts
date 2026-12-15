import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Supabase client with the secret key, for managing ad files in Storage.
 * Only used on your own computer; the live site never needs the secret key.
 */
export function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("Add SUPABASE_SECRET_KEY (and NEXT_PUBLIC_SUPABASE_URL) to .env to manage ads.");
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
