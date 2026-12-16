"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import {
  GRANULARITY_OPTIONS,
  RANGE_PRESETS,
} from "@/lib/analytics/config";
import {
  defaultCustomDates,
  parseDateInput,
} from "@/lib/analytics/date-range";
import type {
  AnalyticsGranularity,
  AnalyticsPreset,
  AnalyticsRange,
} from "@/lib/analytics/types";

export function AnalyticsFilterBar({
  preset,
  granularity,
  range,
  maxDate,
  isLoading,
  onPresetChange,
  onGranularityChange,
  onCustomApply,
}: {
  preset: AnalyticsPreset;
  granularity: AnalyticsGranularity;
  range: AnalyticsRange | null;
  maxDate: string;
  isLoading: boolean;
  onPresetChange: (preset: AnalyticsPreset) => void;
  onGranularityChange: (granularity: AnalyticsGranularity) => void;
  onCustomApply: (from: string, to: string) => void;
}) {
  const fallback = range
    ? defaultCustomDates(range)
    : { from: maxDate, to: maxDate };
  const [customFrom, setCustomFrom] = useState(fallback.from);
  const [customTo, setCustomTo] = useState(fallback.to);
  const [customError, setCustomError] = useState<string | null>(null);

  useEffect(() => {
    if (preset === "custom" && range && fallback.from && fallback.to) {
      setCustomFrom(fallback.from);
      setCustomTo(fallback.to);
    }
    // Only re-seed the inputs when the dashboard moves into a custom range.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset]);

  function applyCustom() {
    const start = parseDateInput(customFrom);
    const end = parseDateInput(customTo);
    if (!start || !end) {
      setCustomError("Choose both a start and an end date.");
      return;
    }
    if (end.getTime() < start.getTime()) {
      setCustomError("The end date cannot be before the start date.");
      return;
    }
    if (end.getTime() > new Date(`${maxDate}T00:00:00.000Z`).getTime()) {
      setCustomError("Future dates are not available yet.");
      return;
    }
    const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
    if (days > 3_650) {
      setCustomError("Custom ranges cannot exceed 10 years.");
      return;
    }
    setCustomError(null);
    onCustomApply(customFrom, customTo);
  }

  return (
    <section
      aria-label="Analytics filters"
      aria-busy={isLoading}
      className="surface-card p-3 sm:p-4 xl:p-5"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between xl:gap-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow shrink-0">Period</span>

            <label className="relative sm:hidden">
              <span className="sr-only">Reporting period</span>
              <select
                value={preset}
                onChange={(event) => onPresetChange(event.target.value as AnalyticsPreset)}
                className="h-9 w-[148px] rounded-full border border-border bg-surface px-3 pr-7 text-[13px] font-medium text-forest focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              >
                {RANGE_PRESETS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="hidden flex-wrap gap-1 sm:flex">
              {RANGE_PRESETS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={preset === option.value}
                  onClick={() => onPresetChange(option.value)}
                  className={cn(
                    "rounded-full px-2 py-1.5 text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 min-[1800px]:px-3 min-[1800px]:text-[13px]",
                    preset === option.value
                      ? "bg-primary text-white"
                      : "bg-background text-muted-foreground hover:bg-sand hover:text-forest",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {preset === "custom" ? (
            <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border border-border bg-background/70 p-2.5">
              <label className="min-w-0 flex-1 basis-[120px]">
                <span className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  From
                </span>
                <input
                  type="date"
                  value={customFrom}
                  max={customTo || maxDate}
                  onChange={(event) => setCustomFrom(event.target.value)}
                  className="h-9 w-full min-w-0 rounded-lg border border-border bg-surface px-2.5 text-[13px] text-forest focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                />
              </label>
              <label className="min-w-0 flex-1 basis-[120px]">
                <span className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  To
                </span>
                <input
                  type="date"
                  value={customTo}
                  min={customFrom || undefined}
                  max={maxDate}
                  onChange={(event) => setCustomTo(event.target.value)}
                  className="h-9 w-full min-w-0 rounded-lg border border-border bg-surface px-2.5 text-[13px] text-forest focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                />
              </label>
              <button
                type="button"
                onClick={applyCustom}
                className="h-9 rounded-full bg-primary px-4 text-[13px] font-semibold text-cream transition-colors hover:bg-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                Apply range
              </button>
              {customError ? (
                <p role="alert" className="w-full text-[13px] text-error">
                  {customError}
                </p>
              ) : null}
            </div>
          ) : null}

          <p className="mt-2 text-[13px] leading-5 text-muted-foreground xl:mt-2.5">
            <span className="font-medium text-forest">{range?.label ?? "Select a period"}</span>
            {range ? <> · compared with {range.comparisonLabel}</> : null}
            {range?.isPartial ? (
              <span className="ml-1.5 rounded-full bg-stone/10 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                In progress
              </span>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 xl:justify-end xl:gap-3">
          <label className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground">
            Group by
            <select
              value={granularity}
              onChange={(event) =>
                onGranularityChange(event.target.value as AnalyticsGranularity)
              }
              className="h-9 rounded-full border border-border bg-surface px-3 pr-7 text-[13px] font-medium text-forest focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 xl:h-10"
              aria-label="Group sales by time period"
            >
              {GRANULARITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          {isLoading ? (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary/8 px-2.5 py-1 text-[12px] font-medium text-primary xl:px-3 xl:py-1.5 xl:text-[12px]"
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary"
              />
              Updating
            </span>
          ) : (
            <span className="hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium text-muted-foreground sm:inline-flex xl:px-3 xl:py-1.5 xl:text-[12px]">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-success" />
              Up to date
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
