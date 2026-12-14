import { z } from "zod";
import { DEFAULT_ANALYTICS_FILTERS } from "./config";
import type { AnalyticsFilters } from "./types";

const dateValue = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD date.")
    .optional(),
);

export const analyticsQuerySchema = z
  .object({
    preset: z
      .enum([
        "today",
        "yesterday",
        "last7",
        "last30",
        "last90",
        "thisMonth",
        "lastMonth",
        "thisYear",
        "custom",
      ])
      .default("last30"),
    from: dateValue,
    to: dateValue,
    granularity: z.enum(["auto", "day", "week", "month", "year"]).default("auto"),
    productSort: z.enum(["revenue", "units"]).default("revenue"),
    productDirection: z.enum(["top", "bottom"]).default("top"),
  })
  .superRefine((value, ctx) => {
    if (value.preset === "custom") {
      if (!value.from) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["from"],
          message: "Choose a start date for the custom range.",
        });
      }
      if (!value.to) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["to"],
          message: "Choose an end date for the custom range.",
        });
      }
    }
    if (value.from && value.to && value.from > value.to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["to"],
        message: "The end date cannot be before the start date.",
      });
    }
  });

export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;

export function toAnalyticsFilters(query: AnalyticsQuery): AnalyticsFilters {
  return {
    preset: query.preset,
    from: query.from,
    to: query.to,
    granularity: query.granularity,
    productSort: query.productSort,
    productDirection: query.productDirection,
  };
}

export function parseAnalyticsFilters(
  input: Record<string, unknown>,
): { filters: AnalyticsFilters; error: string | null } {
  const parsed = analyticsQuerySchema.safeParse(input);
  if (!parsed.success) {
    return {
      filters: DEFAULT_ANALYTICS_FILTERS,
      error: parsed.error.issues[0]?.message ?? "Invalid analytics filters.",
    };
  }
  return { filters: toAnalyticsFilters(parsed.data), error: null };
}
