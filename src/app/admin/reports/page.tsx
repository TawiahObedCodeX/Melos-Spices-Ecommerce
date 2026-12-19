import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-page";
import {
  ReportExportActions,
  ReportsDashboard,
} from "@/components/admin/reports/reports-dashboard";
import { Stat } from "@/components/ui/card";
import { formatChange, formatCurrency, formatNumber } from "@/lib/analytics/format";
import { DEFAULT_ANALYTICS_FILTERS } from "@/lib/analytics/config";
import { resolveAnalyticsRange } from "@/lib/analytics/date-range";
import { getAnalytics } from "@/lib/analytics/queries";
import type { AnalyticsData, AnalyticsFilters } from "@/lib/analytics/types";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { requireStaffPage, userHasPermission } from "@/lib/auth/session";
import { logger } from "@/lib/logger";
import { getReportExtras } from "@/lib/reports/queries";
import type { ReportBundle, ReportExtras } from "@/lib/reports/types";

export const metadata: Metadata = {
  title: "Reports",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const DAY_OPTIONS = [7, 30, 90] as const;

function comparisonHint(change: number | null, detail: string): string {
  return change === null
    ? `No comparison · ${detail}`
    : `${formatChange(change)} vs previous period · ${detail}`;
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const user = await requireStaffPage(PERMISSIONS.REPORTS_VIEW);
  const query = await searchParams;
  const requestedDays = Number(query.days);
  const days = DAY_OPTIONS.find((option) => option === requestedDays) ?? 30;
  const preset: AnalyticsFilters["preset"] =
    days === 7 ? "last7" : days === 30 ? "last30" : "last90";

  const filters: AnalyticsFilters = {
    ...DEFAULT_ANALYTICS_FILTERS,
    preset,
    granularity: "day",
    productSort: "revenue",
    productDirection: "top",
  };
  const now = new Date();
  const range = resolveAnalyticsRange(filters, now);

  let analytics: AnalyticsData | null = null;
  let extras: ReportExtras | null = null;
  let loadError: string | null = null;

  const [analyticsResult, extrasResult] = await Promise.allSettled([
    getAnalytics(filters, now),
    getReportExtras(range.from, range.to),
  ]);

  if (analyticsResult.status === "fulfilled") {
    analytics = analyticsResult.value;
  } else {
    logger.error("Reports page analytics aggregation failed", {
      error:
        analyticsResult.reason instanceof Error
          ? analyticsResult.reason.message
          : String(analyticsResult.reason),
      stack:
        analyticsResult.reason instanceof Error ? analyticsResult.reason.stack : undefined,
    });
  }

  if (extrasResult.status === "fulfilled") {
    extras = extrasResult.value;
  } else {
    logger.error("Reports page extras aggregation failed", {
      error:
        extrasResult.reason instanceof Error
          ? extrasResult.reason.message
          : String(extrasResult.reason),
      stack:
        extrasResult.reason instanceof Error ? extrasResult.reason.stack : undefined,
    });
  }

  const canExport = userHasPermission(user, PERMISSIONS.REPORTS_EXPORT);

  // Fall back to empty report extras so the main analytics report can still render.
  const safeExtras: ReportExtras = extras ?? {
    dailyOrders: {},
    newCustomers: 0,
    repeatBuyers: 0,
    buyingCustomers: 0,
    refundedAmount: 0,
    refundCount: 0,
    allTimeRevenue: 0,
    allTimeOrders: 0,
    discounts: 0,
    shipping: 0,
  };

  if (!analytics) {
    loadError = "The report could not load its figures. Please try again.";
    return (
      <div>
        <AdminPageHeader
          eyebrow="Overview"
          title="Reports"
          description="Revenue, product and customer performance computed live from settled orders. Cancelled, refunded and failed orders are excluded from sales figures."
          actions={
            <div
              role="group"
              aria-label="Report period"
              className="inline-flex rounded-full border border-border bg-background p-0.5"
            >
              {DAY_OPTIONS.map((option) => (
                <a
                  key={option}
                  href={`/admin/reports?days=${option}`}
                  aria-current={days === option ? "page" : undefined}
                  className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                    days === option
                      ? "bg-forest text-white shadow-soft"
                      : "text-muted-foreground hover:bg-surface hover:text-forest"
                  }`}
                >
                  {option}d
                </a>
              ))}
            </div>
          }
        />
        <div className="rounded-2xl border border-error/20 bg-error/5 px-4 py-3 text-sm text-error" role="status" aria-live="polite">
          {loadError}
        </div>
      </div>
    );
  }

  const bundle: ReportBundle = { analytics, extras: safeExtras };
  const repeatRate =
    safeExtras.buyingCustomers > 0
      ? Math.round((safeExtras.repeatBuyers / safeExtras.buyingCustomers) * 100)
      : 0;
  const extrasWarning = !extras
    ? "Some report details could not be loaded. Revenue and product charts are shown below."
    : null;

  return (
    <div>
      <AdminPageHeader
        eyebrow="Overview"
        title="Reports"
        description="Revenue, product and customer performance computed live from settled orders. Cancelled, refunded and failed orders are excluded from sales figures."
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <div
              role="group"
              aria-label="Report period"
              className="inline-flex rounded-full border border-border bg-background p-0.5"
            >
              {DAY_OPTIONS.map((option) => (
                <a
                  key={option}
                  href={`/admin/reports?days=${option}`}
                  aria-current={days === option ? "page" : undefined}
                  className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                    days === option
                      ? "bg-forest text-white shadow-soft"
                      : "text-muted-foreground hover:bg-surface hover:text-forest"
                  }`}
                >
                  {option}d
                </a>
              ))}
            </div>
            <ReportExportActions bundle={bundle} canExport={canExport} />
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label={`Revenue (${days}d)`}
          value={formatCurrency(analytics.kpis.revenue.value)}
          hint={comparisonHint(
            analytics.kpis.revenue.change,
            `${formatNumber(analytics.kpis.orders.value)} paid orders`,
          )}
        />
        <Stat
          label={`Average order (${days}d)`}
          value={formatCurrency(analytics.kpis.averageOrderValue.value)}
          hint={comparisonHint(
            analytics.kpis.averageOrderValue.change,
            `${formatNumber(analytics.kpis.productsSold.value)} units sold`,
          )}
          tone="gold"
        />
        <Stat
          label={`New customers (${days}d)`}
          value={formatNumber(safeExtras.newCustomers)}
          hint="Registered accounts created in range"
          tone="clay"
        />
        <Stat
          label="Repeat buyers"
          value={`${repeatRate}%`}
          hint={`${formatNumber(safeExtras.repeatBuyers)} of ${formatNumber(safeExtras.buyingCustomers)} buying customers`}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="All-time revenue"
          value={formatCurrency(safeExtras.allTimeRevenue)}
          hint={`${formatNumber(safeExtras.allTimeOrders)} paid orders`}
        />
        <Stat
          label="Discounts given"
          value={formatCurrency(safeExtras.discounts)}
          hint="All time, paid orders"
        />
        <Stat
          label="Refunded in range"
          value={formatCurrency(safeExtras.refundedAmount)}
          hint={`${formatNumber(safeExtras.refundCount)} completed refunds`}
        />
        <Stat
          label="Shipping collected"
          value={formatCurrency(safeExtras.shipping)}
          hint="All time, paid orders"
          tone="gold"
        />
      </div>

      {extrasWarning ? (
        <div className="mt-3 rounded-2xl border border-amber-300/50 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status" aria-live="polite">
          {extrasWarning}
        </div>
      ) : null}

      <p className="mt-3 text-[12px] leading-5 text-muted-foreground">
        Range: {analytics.range.label}. Revenue is grouped by settlement date (UTC); comparisons use
        the equal-length previous period. Refunds and discounts are shown separately, never netted
        silently.
      </p>

      <ReportsDashboard bundle={bundle} />
    </div>
  );
}
