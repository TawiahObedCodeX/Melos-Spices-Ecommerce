/**
 * Presentation helpers shared by the analytics charts.
 * Client-safe (no DB/server imports).
 */

export const CHART_COLORS = {
  // brand
  terracotta: "#B94A32",
  terracottaDeep: "#8F3524",
  saffron: "#D6A34A",
  saffronSoft: "#E7C97A",
  charcoal: "#292820",
  sand: "#E9E3D8",
  porcelain: "#F7F5F0",
  white: "#FFFFFF",
  success: "#5E7A5A",
  danger: "#B45A4A",
  info: "#6B8FA8",
  neutral: "#9A948A",
  // compat aliases used by existing reports components
  chilli: "#B94A32",
  deepRed: "#8F3524",
  orange: "#D6A34A",
  gold: "#E7C97A",
  brown: "#8C7B6A",
  ivory: "#F7F5F0",
  cream: "#E9E3D8",
  cocoa: "#292820",
} as const;

export const CATEGORICAL_COLORS = [
  CHART_COLORS.terracotta,
  CHART_COLORS.saffron,
  "#7A8F6A",
  "#6B8FA8",
  "#A86B5A",
  "#8C7B6A",
  "#C98B6A",
  "#B7A46A",
  "#7D746A",
] as const;

export const CURRENT_SERIES_COLOR = CHART_COLORS.terracotta;
export const PREVIOUS_SERIES_COLOR = "#B9AEA1";

export const ORDER_STATUS_COLORS: Record<string, string> = {
  PENDING_PAYMENT: "#D6A34A",
  PAYMENT_PROCESSING: "#D9B86A",
  PAID: "#6B8FA8",
  CONFIRMED: "#7A8F9A",
  PROCESSING: "#8A7FA8",
  PACKED: "#B98A5E",
  SHIPPED: "#6B8FA8",
  OUT_FOR_DELIVERY: "#5E8A96",
  DELIVERED: "#5E7A5A",
  CANCELLED: "#9A948A",
  REFUND_REQUESTED: "#D08A5A",
  REFUNDED: "#B45A4A",
  FAILED: "#B45A4A",
};

export function statusColor(status: string): string {
  return ORDER_STATUS_COLORS[status] ?? CHART_COLORS.neutral;
}

const currencyFormatter = new Intl.NumberFormat("en-GH", {
  style: "currency",
  currency: "GHS",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const currencyWholeFormatter = new Intl.NumberFormat("en-GH", {
  style: "currency",
  currency: "GHS",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const compactCurrencyFormatter = new Intl.NumberFormat("en-GH", {
  style: "currency",
  currency: "GHS",
  notation: "compact",
  maximumFractionDigits: 1,
});

const compactNumberFormatter = new Intl.NumberFormat("en-GH", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const numberFormatter = new Intl.NumberFormat("en-GH");

const decimalFormatter = new Intl.NumberFormat("en-GH", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export function formatCurrency(value: number): string {
  return Number.isFinite(value) ? currencyFormatter.format(value) : "—";
}
export function formatCurrencyWhole(value: number): string {
  return Number.isFinite(value) ? currencyWholeFormatter.format(value) : "—";
}
export function formatCompactCurrency(value: number): string {
  return Number.isFinite(value) ? compactCurrencyFormatter.format(value) : "—";
}
export function formatNumber(value: number): string {
  return Number.isFinite(value) ? numberFormatter.format(value) : "—";
}
export function formatCompactNumber(value: number): string {
  return Number.isFinite(value) ? compactNumberFormatter.format(value) : "—";
}
export function formatShare(value: number): string {
  return Number.isFinite(value) ? `${decimalFormatter.format(value)}%` : "—";
}
export function formatChange(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "No comparison";
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${decimalFormatter.format(rounded)}%`;
}
export function truncateLabel(value: string, max = 22): string {
  if (value.length <= max) return value;
  return `${value.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}
export function chartAriaLabel(title: string, description: string): string {
  return `${title}. ${description}`;
}
