import type { AnalyticsFilters, AnalyticsGranularity, AnalyticsPreset } from "./types";

export const RANGE_PRESETS: ReadonlyArray<{
  value: AnalyticsPreset;
  label: string;
  shortLabel: string;
}> = [
  { value: "today", label: "Today", shortLabel: "Today" },
  { value: "yesterday", label: "Yesterday", shortLabel: "Yesterday" },
  { value: "last7", label: "Last 7 days", shortLabel: "7D" },
  { value: "last30", label: "Last 30 days", shortLabel: "30D" },
  { value: "last90", label: "Last 90 days", shortLabel: "90D" },
  { value: "thisMonth", label: "This month", shortLabel: "This month" },
  { value: "lastMonth", label: "Last month", shortLabel: "Last month" },
  { value: "thisYear", label: "This year", shortLabel: "This year" },
  { value: "custom", label: "Custom range", shortLabel: "Custom" },
];

export const GRANULARITY_OPTIONS: ReadonlyArray<{
  value: AnalyticsGranularity;
  label: string;
}> = [
  { value: "auto", label: "Auto" },
  { value: "day", label: "Daily" },
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
  { value: "year", label: "Yearly" },
];

export const DEFAULT_ANALYTICS_FILTERS: AnalyticsFilters = {
  preset: "last30",
  granularity: "auto",
  productSort: "revenue",
  productDirection: "top",
};

export const SALES_LIMIT = 8;

/** Number of product/category rows a chart can comfortably show. */
export const PRODUCT_CHART_LIMIT = 8;
