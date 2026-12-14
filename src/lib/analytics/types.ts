/**
 * Shared, serialisable analytics contracts.
 *
 * This module is intentionally free of server-only imports so the admin
 * dashboard can use the same types as the aggregation layer.
 */

export type AnalyticsPreset =
  | "today"
  | "yesterday"
  | "last7"
  | "last30"
  | "last90"
  | "thisMonth"
  | "lastMonth"
  | "thisYear"
  | "custom";

export type AnalyticsBucket = "day" | "week" | "month" | "year";
export type AnalyticsGranularity = "auto" | AnalyticsBucket;
export type ProductMetric = "revenue" | "units";
export type ProductDirection = "top" | "bottom";

export interface AnalyticsFilters {
  preset: AnalyticsPreset;
  from?: string;
  to?: string;
  granularity: AnalyticsGranularity;
  productSort: ProductMetric;
  productDirection: ProductDirection;
}

/** Resolved boundaries. `to` and `previousTo` are exclusive. */
export interface ResolvedAnalyticsRange {
  preset: AnalyticsPreset;
  from: Date;
  to: Date;
  previousFrom: Date;
  previousTo: Date;
  bucket: AnalyticsBucket;
  days: number;
  label: string;
  shortLabel: string;
  comparisonLabel: string;
  isPartial: boolean;
}

/** JSON-safe range sent to the client. */
export interface AnalyticsRange {
  preset: AnalyticsPreset;
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  bucket: AnalyticsBucket;
  days: number;
  label: string;
  shortLabel: string;
  comparisonLabel: string;
  isPartial: boolean;
}

export interface KpiMetric {
  value: number;
  previous: number;
  /** Percentage change, or null when there is no valid comparison period. */
  change: number | null;
}

export interface AnalyticsKpis {
  revenue: KpiMetric;
  orders: KpiMetric;
  productsSold: KpiMetric;
  averageOrderValue: KpiMetric;
}

export interface SalesPoint {
  bucket: string;
  label: string;
  tooltipLabel: string;
  current: number;
  previous: number;
}

export interface ProductPerformanceRow {
  key: string;
  name: string;
  units: number;
  revenue: number;
}

export interface OrderStatusRow {
  status: string;
  label: string;
  count: number;
  share: number;
}

export interface CategoryRevenueRow {
  name: string;
  units: number;
  revenue: number;
  share: number;
}

export interface AnalyticsData {
  generatedAt: string;
  range: AnalyticsRange;
  kpis: AnalyticsKpis;
  salesSeries: SalesPoint[];
  salesTotalCurrent: number;
  salesTotalPrevious: number;
  products: ProductPerformanceRow[];
  productSort: ProductMetric;
  productDirection: ProductDirection;
  orderStatuses: OrderStatusRow[];
  orderTotal: number;
  categories: CategoryRevenueRow[];
  categoryTotal: number;
}
