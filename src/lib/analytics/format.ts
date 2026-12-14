/**
 * Presentation helpers shared by the analytics charts.
 *
 * These helpers are client-safe (no database or server imports) so they can be
 * used by both the server-rendered dashboard shell and the interactive charts.
 */

export const CHART_COLORS = {
  chilli: "#A92525",
  deepRed: "#801B1B",
  orange: "#E66B24",
  gold: "#E5AC28",
  ivory: "#FFF4E3",
  cream: "#F3E3C9",
  cocoa: "#302019",
  brown: "#765D4C",
} as const;

/** Ordered palette used for categorical series (categories, statuses). */
export const CATEGORICAL_COLORS = [
  CHART_COLORS.chilli,
  CHART_COLORS.orange,
  CHART_COLORS.gold,
  CHART_COLORS.brown,
  CHART_COLORS.deepRed,
  "#B98A5E",
  "#8A6A3B",
  "#C9A227",
  "#A86B5A",
  "#6E7B5B",
] as const;

export const CURRENT_SERIES_COLOR = CHART_COLORS.chilli;
export const PREVIOUS_SERIES_COLOR = "#B8A28D";

/**
 * Deterministic status colours. Keeping the mapping stable means a status
 * keeps its colour when other statuses drop out of the selected period.
 */
export const ORDER_STATUS_COLORS: Record<string, string> = {
  PENDING_PAYMENT: "#C9A227",
  PAYMENT_PROCESSING: "#D9B45B",
  PAID: "#A92525",
  CONFIRMED: "#B6472E",
  PROCESSING: "#E66B24",
  PACKED: "#E5AC28",
  SHIPPED: "#B98A5E",
  OUT_FOR_DELIVERY: "#8A6A3B",
  DELIVERED: "#801B1B",
  CANCELLED: "#765D4C",
  REFUND_REQUESTED: "#A86B5A",
  REFUNDED: "#8B6750",
  FAILED: "#5A4638",
};

export function statusColor(status: string): string {
  return ORDER_STATUS_COLORS[status] ?? CHART_COLORS.brown;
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

/** Currency without pesewas — used for KPI values where space is tight. */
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

/** Screen-reader summary for a chart, kept in the DOM but visually hidden. */
export function chartAriaLabel(title: string, description: string): string {
  return `${title}. ${description}`;
}
