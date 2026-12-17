"use client";

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import {
  CURRENT_SERIES_COLOR,
  PREVIOUS_SERIES_COLOR,
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
} from "@/lib/analytics/format";
import type { AnalyticsRange, SalesPoint } from "@/lib/analytics/types";
import { ChartCard, ChartEmpty } from "./chart-card";
import { TooltipCard, TooltipFooter, TooltipRow, TooltipTitle } from "./chart-tooltip";
import { useChartScale } from "./use-chart-scale";
import { usePrefersReducedMotion } from "./use-prefers-reduced-motion";

function SalesTooltip({ active, payload }: TooltipContentProps) {
  const point = payload?.[0]?.payload as SalesPoint | undefined;
  if (!active || !point) return null;

  const difference = point.current - point.previous;
  const hasPrevious = point.previous > 0;

  return (
    <TooltipCard className="w-[220px] sm:w-[260px]">
      <TooltipTitle>{point.tooltipLabel}</TooltipTitle>
      <TooltipRow color={CURRENT_SERIES_COLOR} label="Revenue" value={formatCurrency(point.current)} />
      <TooltipRow color="#8A837A" label="Orders" value={formatNumber(point.orders)} />
      <TooltipRow
        color={PREVIOUS_SERIES_COLOR}
        dashed
        label="Previous period"
        value={formatCurrency(point.previous)}
      />
      <TooltipFooter>
        {hasPrevious
          ? `${difference >= 0 ? "Up" : "Down"} ${formatCurrency(Math.abs(difference))} vs the prior period${
              point.previousOrders ? ` (${formatNumber(point.previousOrders)} orders)` : ""
            }.`
          : "No settled revenue in the matching prior period."}
      </TooltipFooter>
    </TooltipCard>
  );
}

export function SalesChart({
  data,
  range,
  currentTotal,
  previousTotal,
}: {
  data: SalesPoint[];
  range: AnalyticsRange;
  currentTotal: number;
  previousTotal: number;
}) {
  const reduceMotion = usePrefersReducedMotion();
  const { desktop, wide } = useChartScale();
  const tickSize = wide ? 13 : desktop ? 12 : 11;
  const yAxisWidth = wide ? 88 : desktop ? 78 : 64;
  const minTickGap = wide ? 40 : desktop ? 28 : 22;
  const isEmpty = data.length === 0 || (currentTotal === 0 && previousTotal === 0);
  const peak = data.reduce<SalesPoint | null>((best, p) => (!best || p.current > best.current ? p : best), null);

  const summary =
    `Revenue over ${range.label}. Selected period ${formatCurrency(currentTotal)}, ` +
    `previous period ${formatCurrency(previousTotal)}. ` +
    data
      .filter((point) => point.current > 0)
      .slice(0, 12)
      .map((point) => `${point.tooltipLabel}: ${formatCurrency(point.current)} (${point.orders} orders)`)
      .join("; ");

  return (
    <ChartCard
      title="Revenue performance"
      description={`Settled revenue (paid orders, excluding cancelled/refunded/failed), grouped by ${range.bucket}. Compared with ${range.comparisonLabel}.`}
      summary={summary}
      action={
        peak && peak.current > 0 ? (
          <div className="rounded-full border border-border bg-background px-3 py-1.5 text-[11px] text-muted-foreground">
            Peak: <span className="font-semibold tabular-nums text-forest">{peak.label}</span>
          </div>
        ) : null
      }
      footer={
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
          <span className="flex items-center gap-2 text-muted-foreground">
            <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: CURRENT_SERIES_COLOR }} />
            Selected period
            <strong className="font-semibold tabular-nums text-forest">{formatCurrency(currentTotal)}</strong>
          </span>
          <span className="flex items-center gap-2 text-muted-foreground">
            <span
              aria-hidden="true"
              className="h-0.5 w-4 rounded-full"
              style={{ backgroundImage: `repeating-linear-gradient(90deg, ${PREVIOUS_SERIES_COLOR} 0 3px, transparent 3px 5px)` }}
            />
            Previous period
            <strong className="font-semibold tabular-nums text-forest">{formatCurrency(previousTotal)}</strong>
          </span>
        </div>
      }
      className="overflow-visible"
    >
      {isEmpty ? (
        <div className="h-[280px] sm:h-[340px] xl:h-[380px]">
          <ChartEmpty
            title="No settled revenue in this period"
            description="When payments settle, revenue will appear here. Try a different date range."
          />
        </div>
      ) : (
        <div className="h-[280px] w-full min-w-0 sm:h-[340px] xl:h-[390px] 2xl:h-[420px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 12, right: 18, left: 0, bottom: 0 }} accessibilityLayer>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CURRENT_SERIES_COLOR} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={CURRENT_SERIES_COLOR} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#ECE7DF" strokeDasharray="3 5" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: tickSize, fill: "#6F6A63" }}
                tickLine={false}
                axisLine={{ stroke: "#E7E1D8" }}
                tickMargin={10}
                minTickGap={minTickGap}
                interval="preserveStartEnd"
              />
              <YAxis
                width={yAxisWidth}
                tick={{ fontSize: tickSize, fill: "#6F6A63" }}
                tickLine={false}
                axisLine={false}
                tickMargin={6}
                tickFormatter={(value: number) => formatCompactCurrency(value)}
              />
              <Tooltip
                content={SalesTooltip}
                cursor={{ stroke: "#D8C8B8", strokeDasharray: "4 4" }}
                wrapperStyle={{ outline: "none", zIndex: 20 }}
              />
              <Area
                type="monotone"
                dataKey="current"
                name="Selected period"
                stroke="none"
                fill="url(#revenueFill)"
                isAnimationActive={!reduceMotion}
                animationDuration={650}
                activeDot={false}
              />
              <Line
                type="monotone"
                dataKey="current"
                name="Selected period"
                stroke={CURRENT_SERIES_COLOR}
                strokeWidth={2.6}
                dot={false}
                activeDot={{ r: 4.5, strokeWidth: 2, stroke: "#FFFFFF", fill: CURRENT_SERIES_COLOR }}
                isAnimationActive={!reduceMotion}
                animationDuration={700}
              />
              <Line
                type="monotone"
                dataKey="previous"
                name="Previous period"
                stroke={PREVIOUS_SERIES_COLOR}
                strokeWidth={1.6}
                strokeDasharray="5 4"
                dot={false}
                activeDot={{ r: 3.5, strokeWidth: 2, stroke: "#FFFFFF", fill: PREVIOUS_SERIES_COLOR }}
                isAnimationActive={!reduceMotion}
                animationDuration={700}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}
