"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { formatChange } from "@/lib/analytics/format";
import type { KpiMetric } from "@/lib/analytics/types";

const ICONS = {
  revenue: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-[18px] w-[18px]">
      <path d="M4 7h16v10H4z" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="2.4" />
      <path d="M7 10.5v3M17 10.5v3" strokeLinecap="round" />
    </svg>
  ),
  orders: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-[18px] w-[18px]">
      <path d="M6 7h12l-1 12H7L6 7Z" strokeLinejoin="round" />
      <path d="M9 9V6a3 3 0 0 1 6 0v3" strokeLinecap="round" />
    </svg>
  ),
  products: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-[18px] w-[18px]">
      <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" strokeLinejoin="round" />
      <path d="m4 7.5 8 4.5 8-4.5M12 12v9" strokeLinejoin="round" />
    </svg>
  ),
  aov: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-[18px] w-[18px]">
      <path d="M5 5h14v14H5z" strokeLinejoin="round" />
      <path d="M8 9h8M8 13h5M8 16h3" strokeLinecap="round" />
    </svg>
  ),
} as const;

export function KpiCard({
  label,
  value,
  metric,
  icon,
  comparisonLabel,
  description,
}: {
  label: string;
  value: string;
  metric: KpiMetric;
  icon: keyof typeof ICONS;
  comparisonLabel: string;
  description?: string;
}) {
  const change = metric.change;
  const trend = change === null ? "none" : change > 0 ? "up" : change < 0 ? "down" : "flat";

  return (
    <article className="surface-card flex min-w-0 flex-col justify-between gap-3 p-4 sm:p-5 xl:gap-4 xl:p-5 2xl:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow text-[12px] tracking-[0.08em]">{label}</p>
          <p className="mt-2 break-words font-display text-[clamp(1.4rem,2.2vw,2.5rem)] leading-tight text-forest tabular-nums">
            {value}
          </p>
        </div>
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sand text-muted-foreground xl:h-10 xl:w-10"
        >
          {ICONS[icon]}
        </span>
      </div>

      <div className="min-w-0">
        {change !== null ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[13px] font-semibold tabular-nums",
              trend === "up" && "bg-success/10 text-success",
              trend === "down" && "bg-error/10 text-error",
              trend === "flat" && "bg-stone/10 text-muted-foreground",
            )}
          >
            {trend !== "flat" ? (
              <svg
                aria-hidden="true"
                viewBox="0 0 12 12"
                className={cn("h-2.5 w-2.5", trend === "down" && "rotate-180")}
                fill="currentColor"
              >
                <path d="M6 1.5 10.5 8h-9L6 1.5Z" />
              </svg>
            ) : null}
            {formatChange(change)}
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full bg-stone/8 px-2 py-1 text-[13px] font-medium text-muted-foreground">
            No comparison
          </span>
        )}
        <p className="mt-1.5 text-[13px] leading-5 text-muted-foreground">
          {change === null ? (
            <>No prior activity in {comparisonLabel}</>
          ) : (
            <>vs {comparisonLabel}</>
          )}
        </p>
        {description ? <p className="mt-1 text-[13px] leading-5 text-muted-foreground/80">{description}</p> : null}
      </div>
    </article>
  );
}

export function KpiGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 xl:gap-4 2xl:grid-cols-4 2xl:gap-5">{children}</div>;
}
