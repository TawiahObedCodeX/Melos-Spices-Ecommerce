"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Shared, mobile-safe tooltip surface. Recharts positions the wrapper; this
 * card keeps the content readable and prevents horizontal overflow on a phone.
 */
export function TooltipCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-surface px-3 py-2.5 text-left shadow-lift xl:w-64 xl:px-3.5 xl:py-3",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function TooltipTitle({ children }: { children: ReactNode }) {
  return <p className="mb-1.5 text-sm font-semibold leading-snug text-forest">{children}</p>;
}

export function TooltipRow({
  color,
  dashed,
  label,
  value,
}: {
  color: string;
  dashed?: boolean;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 text-[13px] leading-5">
      <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
        <span
          aria-hidden="true"
          className="h-0.5 w-3 shrink-0 rounded-full"
          style={
            dashed
              ? { backgroundImage: `repeating-linear-gradient(90deg, ${color} 0 3px, transparent 3px 5px)` }
              : { backgroundColor: color }
          }
        />
        <span className="truncate">{label}</span>
      </span>
      <span className="shrink-0 font-semibold tabular-nums text-forest">{value}</span>
    </div>
  );
}

export function TooltipFooter({ children }: { children: ReactNode }) {
  return (
    <p className="mt-1.5 border-t border-border/70 pt-1.5 text-[12px] leading-5 text-muted-foreground">{children}</p>
  );
}
