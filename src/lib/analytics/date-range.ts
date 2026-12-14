import type {
  AnalyticsBucket,
  AnalyticsFilters,
  AnalyticsGranularity,
  AnalyticsRange,
  ResolvedAnalyticsRange,
} from "./types";

const MS_PER_DAY = 86_400_000;
const MAX_CUSTOM_DAYS = 3_650;
const MAX_BUCKETS = 5_000;

/**
 * Analytics boundaries are calculated in UTC.
 *
 * Melo's Spices operates in Ghana (Africa/Accra, UTC+0, no daylight saving),
 * so a UTC midnight is the same instant as a storefront midnight. Keeping the
 * calculations in UTC also makes the result identical on the server, in tests
 * and inside every browser.
 */
export class AnalyticsRangeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AnalyticsRangeError";
  }
}

export function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function addUtcDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

function startOfUtcMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function addUtcMonths(date: Date, months: number): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
}

function startOfUtcYear(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
}

export function toDateInputValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Parse a `YYYY-MM-DD` value as a UTC midnight, rejecting impossible dates. */
export function parseDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

const dayFormatter = new Intl.DateTimeFormat("en-GH", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const dayYearFormatter = new Intl.DateTimeFormat("en-GH", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const monthFormatter = new Intl.DateTimeFormat("en-GH", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const rangeFormatter = new Intl.DateTimeFormat("en-GH", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function inclusiveEnd(date: Date): Date {
  return new Date(date.getTime() - 1);
}

export function formatUtcDateRange(from: Date, toExclusive: Date): string {
  const end = inclusiveEnd(toExclusive);
  if (end.getTime() < from.getTime()) return dayYearFormatter.format(from);
  try {
    return rangeFormatter.formatRange(from, end);
  } catch {
    return `${dayYearFormatter.format(from)} – ${dayYearFormatter.format(end)}`;
  }
}

export function formatBucketLabel(bucket: Date, granularity: AnalyticsBucket): string {
  if (granularity === "month") return monthFormatter.format(bucket);
  if (granularity === "year") return String(bucket.getUTCFullYear());
  return dayFormatter.format(bucket);
}

export function formatBucketTooltip(bucket: Date, granularity: AnalyticsBucket): string {
  if (granularity === "month" || granularity === "year") return monthFormatter.format(bucket);
  return dayYearFormatter.format(bucket);
}

function autoBucket(days: number): AnalyticsBucket {
  if (days <= 45) return "day";
  if (days <= 180) return "week";
  if (days <= 730) return "month";
  return "year";
}

function bucketStart(date: Date, bucket: AnalyticsBucket): Date {
  if (bucket === "day") return startOfUtcDay(date);
  if (bucket === "week") {
    const start = startOfUtcDay(date);
    const offset = (start.getUTCDay() + 6) % 7; // Monday-based week
    return addUtcDays(start, -offset);
  }
  if (bucket === "month") return startOfUtcMonth(date);
  return startOfUtcYear(date);
}

function addBucket(date: Date, bucket: AnalyticsBucket): Date {
  if (bucket === "day") return addUtcDays(date, 1);
  if (bucket === "week") return addUtcDays(date, 7);
  if (bucket === "month") return addUtcMonths(date, 1);
  return new Date(Date.UTC(date.getUTCFullYear() + 1, 0, 1));
}

/** Every bucket start that intersects the half-open `[from, to)` period. */
export function generateBucketStarts(from: Date, to: Date, bucket: AnalyticsBucket): Date[] {
  const starts: Date[] = [];
  let cursor = bucketStart(from, bucket);
  const end = to.getTime() > from.getTime() ? to : new Date(from.getTime() + 1);
  while (cursor.getTime() < end.getTime() && starts.length < MAX_BUCKETS) {
    starts.push(cursor);
    cursor = addBucket(cursor, bucket);
  }
  if (starts.length === 0) starts.push(bucketStart(from, bucket));
  return starts;
}

function presetShortLabel(preset: AnalyticsFilters["preset"], days: number): string {
  switch (preset) {
    case "today":
      return "Today";
    case "yesterday":
      return "Yesterday";
    case "last7":
      return "Last 7 days";
    case "last30":
      return "Last 30 days";
    case "last90":
      return "Last 90 days";
    case "thisMonth":
      return "This month";
    case "lastMonth":
      return "Last month";
    case "thisYear":
      return "This year";
    case "custom":
      return `${days} day${days === 1 ? "" : "s"}`;
  }
}

/**
 * Resolve a preset or custom range into precise UTC boundaries.
 * `to` is exclusive so adjacent periods never double-count a boundary instant.
 */
export function resolveAnalyticsRange(
  filters: AnalyticsFilters,
  now: Date = new Date(),
): ResolvedAnalyticsRange {
  const today = startOfUtcDay(now);
  let from: Date;
  let to: Date;
  let isPartial = false;

  switch (filters.preset) {
    case "today":
      from = today;
      to = now.getTime() > today.getTime() ? now : new Date(today.getTime() + 1);
      isPartial = true;
      break;
    case "yesterday":
      from = addUtcDays(today, -1);
      to = today;
      break;
    case "last7":
      from = addUtcDays(today, -6);
      to = now.getTime() > from.getTime() ? now : new Date(from.getTime() + 1);
      isPartial = true;
      break;
    case "last30":
      from = addUtcDays(today, -29);
      to = now.getTime() > from.getTime() ? now : new Date(from.getTime() + 1);
      isPartial = true;
      break;
    case "last90":
      from = addUtcDays(today, -89);
      to = now.getTime() > from.getTime() ? now : new Date(from.getTime() + 1);
      isPartial = true;
      break;
    case "thisMonth":
      from = startOfUtcMonth(today);
      to = now.getTime() > from.getTime() ? now : new Date(from.getTime() + 1);
      isPartial = true;
      break;
    case "lastMonth":
      from = addUtcMonths(startOfUtcMonth(today), -1);
      to = startOfUtcMonth(today);
      break;
    case "thisYear":
      from = startOfUtcYear(today);
      to = now.getTime() > from.getTime() ? now : new Date(from.getTime() + 1);
      isPartial = true;
      break;
    case "custom": {
      if (!filters.from || !filters.to) {
        throw new AnalyticsRangeError("Choose both a start and an end date for the custom range.");
      }
      const start = parseDateInput(filters.from);
      const end = parseDateInput(filters.to);
      if (!start || !end) {
        throw new AnalyticsRangeError("Custom dates must be valid calendar dates.");
      }
      if (end.getTime() < start.getTime()) {
        throw new AnalyticsRangeError("The end date cannot be before the start date.");
      }
      from = start;
      to = addUtcDays(end, 1);
      const span = Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
      if (span > MAX_CUSTOM_DAYS) {
        throw new AnalyticsRangeError(`Custom ranges cannot exceed ${MAX_CUSTOM_DAYS} days.`);
      }
      break;
    }
    default: {
      const exhaustive: never = filters.preset;
      throw new AnalyticsRangeError(`Unknown reporting period: ${String(exhaustive)}`);
    }
  }

  const duration = to.getTime() - from.getTime();
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new AnalyticsRangeError("The reporting period is empty.");
  }

  const previousTo = new Date(from.getTime());
  const previousFrom = new Date(from.getTime() - duration);
  const days = Math.max(1, Math.ceil(duration / MS_PER_DAY));
  const bucket =
    filters.granularity === "auto" ? autoBucket(days) : filters.granularity;

  return {
    preset: filters.preset,
    from,
    to,
    previousFrom,
    previousTo,
    bucket,
    days,
    label: formatUtcDateRange(from, to),
    shortLabel: presetShortLabel(filters.preset, days),
    comparisonLabel: formatUtcDateRange(previousFrom, previousTo),
    isPartial,
  };
}

export function serializeAnalyticsRange(range: ResolvedAnalyticsRange): AnalyticsRange {
  return {
    preset: range.preset,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    previousFrom: range.previousFrom.toISOString(),
    previousTo: range.previousTo.toISOString(),
    bucket: range.bucket,
    days: range.days,
    label: range.label,
    shortLabel: range.shortLabel,
    comparisonLabel: range.comparisonLabel,
    isPartial: range.isPartial,
  };
}

export function defaultCustomDates(range: AnalyticsRange): { from: string; to: string } {
  const end = new Date(range.to);
  return {
    from: range.from.slice(0, 10),
    to: toDateInputValue(new Date(end.getTime() - 1)),
  };
}

export function formatGranularityLabel(granularity: AnalyticsGranularity): string {
  switch (granularity) {
    case "auto":
      return "Auto";
    case "day":
      return "Daily";
    case "week":
      return "Weekly";
    case "month":
      return "Monthly";
    case "year":
      return "Yearly";
  }
}
