import type { Metadata } from "next";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page";
import { Badge } from "@/components/ui/card";
import { DEFAULT_ANALYTICS_FILTERS } from "@/lib/analytics/config";
import { toDateInputValue } from "@/lib/analytics/date-range";
import { analyticsQuerySchema, toAnalyticsFilters } from "@/lib/analytics/params";
import { getAnalytics } from "@/lib/analytics/queries";
import type { AnalyticsData, AnalyticsFilters } from "@/lib/analytics/types";
import { AnalyticsDashboard } from "@/components/admin/analytics/analytics-dashboard";
import { logger } from "@/lib/logger";

export const metadata: Metadata = {
  title: "Analytics",
  description: "Sales, product, order-status and category performance for Melo's Spices.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaffPage(PERMISSIONS.ANALYTICS_VIEW);

  const query = await searchParams;
  const now = new Date();
  const maxDate = toDateInputValue(now);

  let filters: AnalyticsFilters = DEFAULT_ANALYTICS_FILTERS;
  let initialError: string | null = null;

  const parsed = analyticsQuerySchema.safeParse(query);
  if (parsed.success) {
    filters = toAnalyticsFilters(parsed.data);
  } else {
    initialError =
      "Some filter values were invalid, so the dashboard is showing the last 30 days.";
  }

  let data: AnalyticsData | null = null;
  try {
    data = await getAnalytics(filters, now);
  } catch (error) {
    logger.error("Analytics page aggregation failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    initialError = "The dashboard could not load its figures. Please try again.";
  }

  return (
    <div>
      <AdminPageHeader
        eyebrow="Overview"
        title="Analytics"
        description="Live sales performance from settled payments. Every chart and KPI follows the same reporting period."
        actions={<Badge tone="forest">Live database</Badge>}
      />
      <AnalyticsDashboard
        initialData={data}
        initialFilters={filters}
        initialError={initialError}
        maxDate={maxDate}
      />
    </div>
  );
}
