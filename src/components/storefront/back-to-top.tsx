"use client";

import { ArrowUp } from "lucide-react";

export function BackToTop() {
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 px-3 py-1.5 text-[11px] font-semibold text-forest transition-colors hover:border-forest hover:bg-forest/5"
    >
      Back to top
      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  );
}
