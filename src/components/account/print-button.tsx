"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-forest/25 px-4 text-[12px] font-semibold text-forest hover:bg-primary/5 print:hidden"
    >
      <Printer className="h-3.5 w-3.5" /> Print
    </button>
  );
}
