"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createSupabaseBrowser } from "@/lib/supabase/client";

/**
 * Listens for changes to ads (Supabase Realtime; RLS limits it to the user's own ads, or all for the admin)
 * and re-renders the page, so payment badges flip the moment the webhook updates the database.
 */
export function LiveRefresh() {
  const router = useRouter();

  useEffect(() => {
    const supabase = createSupabaseBrowser();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let stopped = false;

    (async () => {
      const { data } = await supabase.auth.getSession();
      if (stopped || !data.session) return;
      await supabase.realtime.setAuth(data.session.access_token);
      channel = supabase
        .channel("ad-payments")
        .on("postgres_changes", { event: "*", schema: "public", table: "Ad" }, () => {
          clearTimeout(timer);
          timer = setTimeout(() => router.refresh(), 250);
        })
        .subscribe();
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      if (channel) supabase.removeChannel(channel);
    };
  }, [router]);

  return null;
}
