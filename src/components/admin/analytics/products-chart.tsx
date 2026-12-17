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
  formatCompactNumber,
  formatCurrency,
  formatNumber,
  truncateLabel,
} from "@/lib/analytics/format";
import type {
  AnalyticsRange,
  ProductDirection,
  ProductMetric,
  ProductPerformanceRow,
} from "@/lib/analytics/types";
import { ChartCard, ChartEmpty, SegmentedControl } from "./chart-card";
import { TooltipCard, TooltipFooter, TooltipRow, TooltipTitle } from "./chart-tooltip";
import { useChartScale } from "./use-chart-scale";
import { usePrefersReducedMotion } from "./use-prefers-reduced-motion";

function ProductTooltip({ active, payload }: TooltipContentProps) {
  const row = payload?.[0]?.payload as ProductPerformanceRow | undefined;
  if (!active || !row) return null;

  return (
    <TooltipCard className="w-[156px] min-[360px]:w-[190px] min-[520px]:w-56 xl:w-60">
      <TooltipTitle>{row.name}</TooltipTitle>
      <TooltipRow color={CHART_COLORS.terracotta} label="Revenue" value={formatCurrency(row.revenue)} />
      <TooltipRow color={CHART_COLORS.saffron} label="Units sold" value={formatNumber(row.units)} />
      <TooltipFooter>All variants of this product are combined.</TooltipFooter>
    </TooltipCard>
  );
}

export function ProductsChart({
  rows,
  range,
  metric,
  direction,
  onMetricChange,
  onDirectionChange,
}: {
  rows: ProductPerformanceRow[];
  range: AnalyticsRange;
  metric: ProductMetric;
  direction: ProductDirection;
  onMetricChange: (metric: ProductMetric) => void;
  onDirectionChange: (direction: ProductDirection) => void;
}) {
  const reduceMotion = usePrefersReducedMotion();
  const { desktop, wide } = useChartScale();
  const tickSize = wide ? 14 : desktop ? 13 : 12;
  const nameWidth = wide ? 198 : desktop ? 186 : 122;
  const nameLength = wide ? 27 : desktop ? 25 : 15;
  const chartHeight = Math.max(
    wide ? 320 : desktop ? 280 : 230,
    rows.length * (wide ? 54 : desktop ? 50 : 44) + (wide ? 30 : 24),
  );
  const nameByKey = new Map(rows.map((row) => [row.key, row.name]));
  const barColor = metric === "revenue" ? CHART_COLORS.terracotta : CHART_COLORS.saffron;
  const units = rows.reduce((sum, row) => sum + row.units, 0);
  const revenue = rows.reduce((sum, row) => sum + row.revenue, 0);
  const metricLabel = metric === "revenue" ? "revenue" : "units";

  const summary =
    `Product performance for ${range.label}. ` +
    (rows.length === 0
      ? "No product sales in this period."
      : `${rows.length} products ranked by ${metricLabel}. ` +
        rows
          .map((row) => `${row.name}: ${formatNumber(row.units)} units, ${formatCurrency(row.revenue)}`)
          .join("; "));

  return (
    <ChartCard
      title="Product performance"
      description={`Settled order items in ${range.label}, ranked by ${metricLabel}. Variants roll up to their product.`}
      summary={summary}
      action={
        <>
          <SegmentedControl
            label="Rank products by"
            value={metric}
            options={[
              { value: "revenue", label: "Revenue" },
              { value: "units", label: "Units" },
            ]}
            onChange={onMetricChange}
          />
          <SegmentedControl
            label="Show products"
            value={direction}
            options={[
              { value: "top", label: "Top" },
              { value: "bottom", label: "Lowest" },
            ]}
            onChange={onDirectionChange}
          />
        </>
      }
      footer={
        rows.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground xl:text-sm">
            <span>{rows.length} products shown</span>
            <span className="tabular-nums">{formatNumber(units)} units</span>
            <span className="tabular-nums">{formatCurrency(revenue)}</span>
            <span className="w-full text-[12px] text-muted-foreground/80 xl:text-[13px]">
              Cancelled, failed and refunded orders are excluded.
            </span>
          </div>
        ) : null
      }
    >
      {rows.length === 0 ? (
        <div className="h-[260px]">
          <ChartEmpty
            title="No product sales yet"
            description="Paid order items will be ranked here as soon as the first sale settles in this period."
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
                tickFormatter={(value: number) =>
                  metric === "revenue" ? formatCompactCurrency(value) : formatCompactNumber(value)
                }
              />
              <YAxis
                type="category"
                dataKey="key"
                width={nameWidth}
                tick={{ fontSize: tickSize, fill: "#292820" }}
                tickLine={false}
                axisLine={false}
                tickMargin={4}
                tickFormatter={(value: string) => truncateLabel(nameByKey.get(value) ?? value, nameLength)}
              />
              <Tooltip
                content={ProductTooltip}
                cursor={{ fill: "rgba(48, 32, 25, 0.04)" }}
                wrapperStyle={{ outline: "none", zIndex: 20 }}
              />
              <Bar
                dataKey={metric}
                name={metric === "revenue" ? "Revenue" : "Units"}
                fill={barColor}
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
