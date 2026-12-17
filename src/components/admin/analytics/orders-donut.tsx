"use client";

import Link from "next/link";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
} from "recharts";
import { formatNumber, formatShare, statusColor } from "@/lib/analytics/format";
import type { AnalyticsRange, OrderStatusRow } from "@/lib/analytics/types";
import { ChartCard, ChartEmpty } from "./chart-card";
import { TooltipCard, TooltipFooter, TooltipRow, TooltipTitle } from "./chart-tooltip";
import { usePrefersReducedMotion } from "./use-prefers-reduced-motion";

function OrderStatusTooltip({ active, payload }: TooltipContentProps) {
  const row = payload?.[0]?.payload as OrderStatusRow | undefined;
  if (!active || !row) return null;

  return (
    <TooltipCard>
      <TooltipTitle>{row.label}</TooltipTitle>
      <TooltipRow color={statusColor(row.status)} label="Orders" value={formatNumber(row.count)} />
      <TooltipFooter>{formatShare(row.share)} of orders created in this period. Click to view orders.</TooltipFooter>
    </TooltipCard>
  );
}

export function OrdersDonut({
  rows,
  total,
  range,
}: {
  rows: OrderStatusRow[];
  total: number;
  range: AnalyticsRange;
}) {
  const reduceMotion = usePrefersReducedMotion();
  const visibleRows = rows.filter((row) => row.count > 0);

  const summary =
    `Order distribution for ${range.label}. ${formatNumber(total)} orders. ` +
    visibleRows.map((row) => `${row.label}: ${formatNumber(row.count)} (${formatShare(row.share)})`).join("; ");

  return (
    <ChartCard
      title="Order distribution"
      description={`All orders created in ${range.label}, by current status.`}
      summary={summary}
      action={<Link href="/admin/orders" className="text-[12px] font-semibold text-primary hover:underline">View orders</Link>}
      footer={
        visibleRows.length > 0 ? (
          <div className="grid gap-x-4 gap-y-1.5 min-[400px]:grid-cols-2 xl:gap-x-5 xl:gap-y-2">
            {visibleRows.map((row) => (
              <Link key={row.status} href={`/admin/orders?status=${encodeURIComponent(row.status)}`} className="flex min-w-0 items-center justify-between gap-3 rounded-lg px-1 py-0.5 text-[13px] transition-colors hover:bg-background xl:text-sm">
                <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full xl:h-2.5 xl:w-2.5"
                    style={{ backgroundColor: statusColor(row.status) }}
                  />
                  <span className="truncate">{row.label}</span>
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {formatNumber(row.count)}
                  <span className="ml-1 text-muted-foreground/60">{formatShare(row.share)}</span>
                </span>
              </Link>
            ))}
          </div>
        ) : null
      }
    >
      {total === 0 ? (
        <div className="h-[250px] xl:h-[280px] 2xl:h-[300px]">
          <ChartEmpty
            title="No orders in this period"
            description="Order statuses will be distributed here once customers start checking out."
          />
        </div>
      ) : (
        <div className="relative h-[236px] w-full min-w-0 sm:h-[250px] xl:h-[280px] 2xl:h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart accessibilityLayer>
              <Pie
                data={visibleRows}
                dataKey="count"
                nameKey="label"
                innerRadius="59%"
                outerRadius="84%"
                paddingAngle={2}
                stroke="#FFFFFF"
                strokeWidth={2}
                isAnimationActive={!reduceMotion}
                animationDuration={550}
              >
                {visibleRows.map((row) => (
                  <Cell key={row.status} fill={statusColor(row.status)} />
                ))}
              </Pie>
              <Tooltip
                content={OrderStatusTooltip}
                wrapperStyle={{ outline: "none", zIndex: 20 }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-[26px] leading-none text-forest tabular-nums xl:text-[30px] 2xl:text-[34px]">
              {formatNumber(total)}
            </span>
            <span className="mt-1 text-[12px] font-semibold uppercase tracking-[0.16em] text-muted-foreground xl:text-[12px]">
              {total === 1 ? "order" : "orders"}
            </span>
          </div>
        </div>
      )}
    </ChartCard>
  );
}
