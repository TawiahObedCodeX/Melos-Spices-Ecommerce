import type { AnalyticsData } from "@/lib/analytics/types";

/** Aggregates that the analytics endpoint does not already provide. */
export interface ReportExtras {
  /** Paid order count per UTC day, keyed by the analytics bucket ISO string. */
  dailyOrders: Record<string, number>;
  newCustomers: number;
  repeatBuyers: number;
  buyingCustomers: number;
  refundedAmount: number;
  refundCount: number;
  allTimeRevenue: number;
  allTimeOrders: number;
  discounts: number;
  shipping: number;
}

/** One serialisable bundle shared by the report charts and both exports. */
export interface ReportBundle {
  analytics: AnalyticsData;
  extras: ReportExtras;
}
