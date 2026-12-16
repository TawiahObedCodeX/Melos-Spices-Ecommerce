"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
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
    <TooltipCard>
      <TooltipTitle>{point.tooltipLabel}</TooltipTitle>
      <TooltipRow color={CURRENT_SERIES_COLOR} label="Selected period" value={formatCurrency(point.current)} />
      <TooltipRow
        color={PREVIOUS_SERIES_COLOR}
        dashed
        label="Previous period"
        value={formatCurrency(point.previous)}
      />
      <TooltipFooter>
        {hasPrevious
          ? `${difference >= 0 ? "▲" : "▼"} ${formatCurrency(Math.abs(difference))} ${
              difference >= 0 ? "ahead of" : "behind"
            } the prior period.`
          : "No paid revenue in the matching prior period."}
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
  const tickSize = wide ? 14 : desktop ? 13 : 12;
  const yAxisWidth = wide ? 88 : desktop ? 80 : 68;
  const minTickGap = wide ? 40 : desktop ? 32 : 26;
  const isEmpty = data.length === 0 || (currentTotal === 0 && previousTotal === 0);

  const summary =
    `Sales over ${range.label}. Selected period ${formatCurrency(currentTotal)}, ` +
    `previous period ${formatCurrency(previousTotal)}. ` +
    data
      .filter((point) => point.current > 0)
      .slice(0, 12)
      .map((point) => `${point.tooltipLabel}: ${formatCurrency(point.current)}`)
      .join("; ");

  return (
    <ChartCard
      title="Sales trend"
      description={`Revenue from settled payments, grouped by ${range.bucket}. Compared with ${range.comparisonLabel}.`}
      summary={summary}
      footer={
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] xl:gap-x-6 xl:text-sm">
          <span className="flex items-center gap-2 text-muted-foreground">
            <span aria-hidden="true" className="h-0.5 w-4 rounded-full" style={{ backgroundColor: CURRENT_SERIES_COLOR }} />
            Selected period
            <strong className="font-semibold tabular-nums text-forest">{formatCurrency(currentTotal)}</strong>
          </span>
          <span className="flex items-center gap-2 text-muted-foreground">
            <span
              aria-hidden="true"
              className="h-0.5 w-4 rounded-full"
              style={{
                backgroundImage: `repeating-linear-gradient(90deg, ${PREVIOUS_SERIES_COLOR} 0 3px, transparent 3px 5px)`,
              }}
            />
            Previous period
            <strong className="font-semibold tabular-nums text-forest">{formatCurrency(previousTotal)}</strong>
          </span>
        </div>
      }
    >
      {isEmpty ? (
        <div className="h-[260px] sm:h-[300px] xl:h-[330px] 2xl:h-[360px]">
          <ChartEmpty
            title="No settled sales in this period"
            description="Once a payment succeeds, daily revenue will appear here. Try widening the date range."
          />
        </div>
      ) : (
        <div className="h-[270px] w-full min-w-0 sm:h-[320px] xl:h-[350px] 2xl:h-[390px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{ top: 8, right: wide ? 30 : 26, left: 0, bottom: 4 }}
              accessibilityLayer
            >
              <CartesianGrid stroke="#E9E3D8" strokeDasharray="3 4" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: tickSize, fill: "#6B6760" }}
                tickLine={false}
                axisLine={{ stroke: "#E9E3D8" }}
                tickMargin={8}
                minTickGap={minTickGap}
                interval="preserveStartEnd"
              />
              <YAxis
                width={yAxisWidth}
                tick={{ fontSize: tickSize, fill: "#6B6760" }}
                tickLine={false}
                axisLine={false}
                tickMargin={4}
                tickFormatter={(value: number) => formatCompactCurrency(value)}
              />
              <Tooltip
                content={SalesTooltip}
                cursor={{ stroke: "#D2AD8D", strokeDasharray: "4 4" }}
                wrapperStyle={{ outline: "none", zIndex: 20 }}
              />
              <Line
                type="monotone"
                dataKey="current"
                name="Selected period"
                stroke={CURRENT_SERIES_COLOR}
                strokeWidth={2.4}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "#FFFFFF", fill: CURRENT_SERIES_COLOR }}
                isAnimationActive={!reduceMotion}
                animationDuration={600}
              />
              <Line
                type="monotone"
                dataKey="previous"
                name="Previous period"
                stroke={PREVIOUS_SERIES_COLOR}
                strokeWidth={1.8}
                strokeDasharray="5 4"
                dot={false}
                activeDot={{ r: 3.5, strokeWidth: 2, stroke: "#FFFFFF", fill: PREVIOUS_SERIES_COLOR }}
                isAnimationActive={!reduceMotion}
                animationDuration={600}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}
