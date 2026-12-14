import { describe, expect, it } from "vitest";
import {
  AnalyticsRangeError,
  addUtcDays,
  generateBucketStarts,
  parseDateInput,
  resolveAnalyticsRange,
  serializeAnalyticsRange,
  startOfUtcDay,
  toDateInputValue,
} from "./date-range";
import { DEFAULT_ANALYTICS_FILTERS } from "./config";
import type { AnalyticsFilters } from "./types";

const NOW = new Date("2026-12-14T12:00:00.000Z");
const TODAY = new Date("2026-12-14T00:00:00.000Z");

function filters(overrides: Partial<AnalyticsFilters> = {}): AnalyticsFilters {
  return { ...DEFAULT_ANALYTICS_FILTERS, ...overrides };
}

function iso(value: Date): string {
  return value.toISOString();
}

describe("analytics date ranges", () => {
  it("starts the day and accepts only real calendar dates", () => {
    expect(iso(startOfUtcDay(NOW))).toBe("2026-12-14T00:00:00.000Z");
    expect(iso(parseDateInput("2026-02-28")!)).toBe("2026-02-28T00:00:00.000Z");
    expect(parseDateInput("2026-02-29")).toBeNull();
    expect(parseDateInput("2026-13-01")).toBeNull();
    expect(parseDateInput("14/12/2026")).toBeNull();
    expect(toDateInputValue(NOW)).toBe("2026-12-14");
  });

  it("resolves today as the elapsed part of the UTC day", () => {
    const range = resolveAnalyticsRange(filters({ preset: "today" }), NOW);
    expect(iso(range.from)).toBe("2026-12-14T00:00:00.000Z");
    expect(iso(range.to)).toBe("2026-12-14T12:00:00.000Z");
    expect(iso(range.previousFrom)).toBe("2026-12-13T12:00:00.000Z");
    expect(iso(range.previousTo)).toBe("2026-12-14T00:00:00.000Z");
    expect(range.days).toBe(1);
    expect(range.bucket).toBe("day");
    expect(range.isPartial).toBe(true);
  });

  it("resolves yesterday as a complete UTC day", () => {
    const range = resolveAnalyticsRange(filters({ preset: "yesterday" }), NOW);
    expect(iso(range.from)).toBe("2026-12-13T00:00:00.000Z");
    expect(iso(range.to)).toBe("2026-12-14T00:00:00.000Z");
    expect(iso(range.previousFrom)).toBe("2026-12-12T00:00:00.000Z");
    expect(range.isPartial).toBe(false);
  });

  it("keeps last-7/30/90 windows adjacent to their comparison windows", () => {
    for (const [preset, days] of [
      ["last7", 7],
      ["last30", 30],
      ["last90", 90],
    ] as const) {
      const range = resolveAnalyticsRange(filters({ preset }), NOW);
      expect(range.days).toBe(days);
      expect(iso(range.previousTo)).toBe(iso(range.from));
      expect(range.to.getTime() - range.from.getTime()).toBe(
        range.previousTo.getTime() - range.previousFrom.getTime(),
      );
      expect(range.isPartial).toBe(true);
    }
  });

  it("starts this month at UTC midnight on the first", () => {
    const range = resolveAnalyticsRange(filters({ preset: "thisMonth" }), NOW);
    expect(iso(range.from)).toBe("2026-12-01T00:00:00.000Z");
    expect(iso(range.to)).toBe("2026-12-14T12:00:00.000Z");
    expect(range.isPartial).toBe(true);
  });

  it("covers the whole previous month without double counting its boundary", () => {
    const range = resolveAnalyticsRange(filters({ preset: "lastMonth" }), NOW);
    expect(iso(range.from)).toBe("2026-11-01T00:00:00.000Z");
    expect(iso(range.to)).toBe("2026-12-01T00:00:00.000Z");
    expect(iso(range.previousTo)).toBe("2026-11-01T00:00:00.000Z");
    expect(range.days).toBe(30);
    expect(range.isPartial).toBe(false);
  });

  it("resolves this year from 1 January", () => {
    const range = resolveAnalyticsRange(filters({ preset: "thisYear" }), NOW);
    expect(iso(range.from)).toBe("2026-01-01T00:00:00.000Z");
    expect(iso(range.to)).toBe("2026-12-14T12:00:00.000Z");
    expect(range.isPartial).toBe(true);
  });

  it("normalises a custom range to whole UTC days and excludes the end boundary", () => {
    const range = resolveAnalyticsRange(
      filters({ preset: "custom", from: "2026-11-01", to: "2026-11-30" }),
      NOW,
    );
    expect(iso(range.from)).toBe("2026-11-01T00:00:00.000Z");
    expect(iso(range.to)).toBe("2026-12-01T00:00:00.000Z");
    expect(iso(range.previousTo)).toBe("2026-11-01T00:00:00.000Z");
    expect(range.days).toBe(30);
    expect(range.label).toContain("2026");
    expect(range.comparisonLabel).toContain("2026");
  });

  it("selects an automatic bucket that keeps charts readable", () => {
    const dayRange = resolveAnalyticsRange(filters({ preset: "last30" }), NOW);
    expect(dayRange.bucket).toBe("day");

    const quarter = resolveAnalyticsRange(
      filters({ preset: "last90" }),
      NOW,
    );
    expect(quarter.bucket).toBe("week");

    const longCustom = resolveAnalyticsRange(
      filters({ preset: "custom", from: "2026-03-01", to: "2026-06-30" }),
      NOW,
    );
    expect(longCustom.bucket).toBe("week");

    const yearCustom = resolveAnalyticsRange(
      filters({ preset: "custom", from: "2025-01-01", to: "2026-12-14" }),
      NOW,
    );
    expect(yearCustom.bucket).toBe("month");
  });

  it("honours an explicit bucket", () => {
    const range = resolveAnalyticsRange(
      filters({ preset: "last30", granularity: "week" }),
      NOW,
    );
    expect(range.bucket).toBe("week");
  });

  it("rejects empty, reversed, impossible and oversized custom ranges", () => {
    expect(() =>
      resolveAnalyticsRange(filters({ preset: "custom", from: "2026-12-10", to: "2026-12-01" }), NOW),
    ).toThrow(AnalyticsRangeError);

    expect(() =>
      resolveAnalyticsRange(filters({ preset: "custom", from: "2026-02-30", to: "2026-03-01" }), NOW),
    ).toThrow(AnalyticsRangeError);

    expect(() => resolveAnalyticsRange(filters({ preset: "custom" }), NOW)).toThrow(
      AnalyticsRangeError,
    );

    expect(() =>
      resolveAnalyticsRange(
        filters({ preset: "custom", from: "2010-01-01", to: "2026-12-14" }),
        NOW,
      ),
    ).toThrow(AnalyticsRangeError);
  });

  it("serialises every boundary to an ISO string", () => {
    const range = resolveAnalyticsRange(filters({ preset: "last7" }), NOW);
    const serialised = serializeAnalyticsRange(range);
    expect(serialised.from).toBe("2026-12-08T00:00:00.000Z");
    expect(serialised.to).toBe("2026-12-14T12:00:00.000Z");
    expect(serialised.previousFrom).toBe("2026-12-01T12:00:00.000Z");
    expect(serialised.previousTo).toBe("2026-12-08T00:00:00.000Z");
    expect(serialised.days).toBe(7);
    expect(serialised.bucket).toBe("day");
  });

  it("generates every bucket touched by a range", () => {
    const days = generateBucketStarts(
      new Date("2026-12-13T00:00:00.000Z"),
      new Date("2026-12-15T00:00:00.000Z"),
      "day",
    );
    expect(days.map(iso)).toEqual([
      "2026-12-13T00:00:00.000Z",
      "2026-12-14T00:00:00.000Z",
    ]);

    const weeks = generateBucketStarts(
      new Date("2026-12-09T00:00:00.000Z"),
      new Date("2026-12-16T00:00:00.000Z"),
      "week",
    );
    expect(weeks.map(iso)).toEqual([
      "2026-12-07T00:00:00.000Z",
      "2026-12-14T00:00:00.000Z",
    ]);

    const months = generateBucketStarts(
      new Date("2026-11-30T00:00:00.000Z"),
      new Date("2027-01-01T00:00:00.000Z"),
      "month",
    );
    expect(months.map(iso)).toEqual([
      "2026-11-01T00:00:00.000Z",
      "2026-12-01T00:00:00.000Z",
    ]);
  });

  it("does not depend on the ambient timezone", () => {
    const originalTz = process.env.TZ;
    try {
      process.env.TZ = "Pacific/Kiritimati";
      const a = resolveAnalyticsRange(filters({ preset: "today" }), NOW);
      process.env.TZ = "America/Los_Angeles";
      const b = resolveAnalyticsRange(filters({ preset: "today" }), NOW);
      expect(iso(a.from)).toBe(iso(b.from));
      expect(iso(a.to)).toBe(iso(b.to));
    } finally {
      if (originalTz === undefined) delete process.env.TZ;
      else process.env.TZ = originalTz;
    }
  });

  it("moves UTC days without crossing a daylight-saving boundary", () => {
    expect(iso(addUtcDays(TODAY, 1))).toBe("2026-12-15T00:00:00.000Z");
    expect(iso(addUtcDays(TODAY, -1))).toBe("2026-12-13T00:00:00.000Z");
  });
});
