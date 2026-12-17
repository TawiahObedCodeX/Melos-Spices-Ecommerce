"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import {
  CHART_COLORS,
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatShare,
  truncateLabel,
} from "@/lib/analytics/format";
import type { AnalyticsRange, CategoryRevenueRow } from "@/lib/analytics/types";
import { ChartCard, ChartEmpty } from "./chart-card";
import { TooltipCard, TooltipFooter, TooltipRow, TooltipTitle } from "./chart-tooltip";
import { useChartScale } from "./use-chart-scale";
import { usePrefersReducedMotion } from "./use-prefers-reduced-motion";

function CategoryTooltip({ active, payload }: TooltipContentProps) {
  const row = payload?.[0]?.payload as CategoryRevenueRow | undefined;
  if (!active || !row) return null;

  return (
    <TooltipCard className="w-[156px] min-[360px]:w-[190px] min-[520px]:w-56 xl:w-60">
      <TooltipTitle>{row.name}</TooltipTitle>
      <TooltipRow color="CHART_COLORS.saffron" label="Revenue" value={formatCurrency(row.revenue)} />
      <TooltipRow color={CHART_COLORS.neutral} label="Units sold" value={formatNumber(row.units)} />
      <TooltipFooter>{formatShare(row.share)} of paid-item revenue in this period.</TooltipFooter>
    </TooltipCard>
  );
}

export function CategoryRevenueChart({
  rows,
  total,
  range,
}: {
  rows: CategoryRevenueRow[];
  total: number;
  range: AnalyticsRange;
}) {
  const reduceMotion = usePrefersReducedMotion();
  const { desktop, wide } = useChartScale();
  const tickSize = wide ? 14 : desktop ? 13 : 12;
  const nameWidth = wide ? 172 : desktop ? 158 : 126;
  const nameLength = wide ? 25 : desktop ? 22 : 16;
  const units = rows.reduce((sum, row) => sum + row.units, 0);
  const chartHeight = Math.max(
    wide ? 320 : desktop ? 280 : 230,
    rows.length * (wide ? 54 : desktop ? 50 : 44) + (wide ? 30 : 24),
  );

  const summary =
    `Revenue by category for ${range.label}. Total ${formatCurrency(total)} across ${formatNumber(units)} units. ` +
    rows.map((row) => `${row.name}: ${formatCurrency(row.revenue)} (${formatShare(row.share)})`).join("; ");

  return (
    <ChartCard
      title="Revenue by category"
      description={`Settled order-item revenue in ${range.label}, attributed to each product's current category.`}
      summary={summary}
      action={<a href="/admin/categories" className="text-[12px] font-semibold text-primary hover:underline">Categories</a>}
      footer={
        rows.length > 0 ? (
          <div className="grid gap-x-5 gap-y-1.5 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:gap-x-6 xl:gap-y-2">
            {rows.map((row) => (
              <div key={row.name} className="flex min-w-0 items-center justify-between gap-3 text-[13px] xl:text-sm">
                <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                  <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-sm bg-accent-600" />
                  <span className="truncate">{row.name}</span>
                </span>
                <span className="shrink-0 font-medium tabular-nums text-forest">{formatShare(row.share)}</span>
              </div>
            ))}
          </div>
        ) : null
      }
    >
      {rows.length === 0 || total === 0 ? (
        <div className="h-[260px] xl:h-[300px] 2xl:h-[320px]">
          <ChartEmpty
            title="No category revenue yet"
            description="Revenue by spice category will appear here once paid order items include products."
          />
        </div>
      ) : (
        <div className="w-full min-w-0" style={{ height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={rows}
              layout="vertical"
              margin={{ top: 4, right: wide ? 38 : desktop ? 32 : 26, left: 0, bottom: 2 }}
              barCategoryGap="24%"
              accessibilityLayer
            >
              <CartesianGrid stroke="#E9E3D8" strokeDasharray="3 4" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fontSize: wide ? 13 : desktop ? 12 : 11, fill: "#6B6760" }}
                tickLine={false}
                axisLine={{ stroke: "#E9E3D8" }}
                tickFormatter={(value: number) => formatCompactCurrency(value)}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={nameWidth}
                tick={{ fontSize: tickSize, fill: "#292820" }}
                tickLine={false}
                axisLine={false}
                tickMargin={4}
                tickFormatter={(value: string) => truncateLabel(value, nameLength)}
              />
              <Tooltip
                content={CategoryTooltip}
                cursor={{ fill: "rgba(48, 32, 25, 0.04)" }}
                wrapperStyle={{ outline: "none", zIndex: 20 }}
              />
              <Bar
                dataKey="revenue"
                name="Revenue"
                fill="CHART_COLORS.saffron"
                radius={[0, 5, 5, 0]}
                maxBarSize={wide ? 26 : desktop ? 24 : 22}
                isAnimationActive={!reduceMotion}
                animationDuration={500}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}
