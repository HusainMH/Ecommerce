"use client";

import { useTransition } from "react";
import { deleteAd } from "./actions";

/** Removes an ad (and its file) after a confirmation prompt. */
export function RemoveAdButton({ id, title, className }: { id: string; title: string; className?: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Remove ad: ${title}`}
      className={className}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!window.confirm(`Remove the ad "${title}"? Its image or video is deleted too.`)) return;
        startTransition(() => deleteAd(id));
      }}
    >
      {pending ? "Removing…" : "Remove"}
    </button>
  );
}
