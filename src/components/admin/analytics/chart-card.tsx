"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ChartCard({
  title,
  description,
  action,
  summary,
  children,
  footer,
  className,
  bodyClassName,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  summary: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("surface-card flex min-w-0 flex-col overflow-hidden", className)}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5 xl:px-6 xl:py-4">
        <div className="min-w-0">
          <h2 className="font-display text-[17px] leading-tight text-forest sm:text-lg xl:text-xl">{title}</h2>
          <p className="mt-1 text-[13px] leading-5 text-muted-foreground xl:text-sm xl:leading-6">{description}</p>
        </div>
        {action ? <div className="flex shrink-0 flex-wrap items-center gap-1.5 xl:gap-2">{action}</div> : null}
      </header>
      <div className={cn("min-w-0 flex-1 px-3 pb-3 pt-4 sm:px-5 sm:pb-4 xl:px-5 xl:pb-5 2xl:px-6", bodyClassName)}>{children}</div>
      {footer ? <div className="border-t border-border/70 px-4 py-3 sm:px-5 xl:px-6 xl:py-3.5">{footer}</div> : null}
      <p className="sr-only">{summary}</p>
    </section>
  );
}

export function ChartEmpty({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex h-full min-h-52 flex-col items-center justify-center px-5 text-center">
      <span aria-hidden="true" className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-sand text-muted-foreground xl:h-11 xl:w-11">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-5 w-5 xl:h-[22px] xl:w-[22px]">
          <path d="M4 19V5m0 14h16" strokeLinecap="round" />
          <path d="M7 15l3-4 3 2 4-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <p className="font-display text-base text-forest xl:text-lg">{title}</p>
      <p className="mt-1 max-w-xs text-[13px] leading-5 text-muted-foreground xl:max-w-sm xl:text-sm xl:leading-6">{description}</p>
    </div>
  );
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full border border-border bg-background p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-full px-2.5 py-1 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 xl:px-3 xl:py-1.5",
            value === option.value
              ? "bg-primary text-cream shadow-soft"
              : "text-muted-foreground hover:bg-surface hover:text-forest",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
