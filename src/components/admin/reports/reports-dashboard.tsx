"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  Pie,
  PieChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { ChartCard, ChartEmpty } from "@/components/admin/analytics/chart-card";
import {
  TooltipCard,
  TooltipFooter,
  TooltipRow,
  TooltipTitle,
} from "@/components/admin/analytics/chart-tooltip";
import { useChartScale } from "@/components/admin/analytics/use-chart-scale";
import { InventoryHealthChart } from "@/components/admin/analytics/inventory-health-chart";
import { usePrefersReducedMotion } from "@/components/admin/analytics/use-prefers-reduced-motion";
import {
  CATEGORICAL_COLORS,
  CHART_COLORS,
  formatChange,
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatShare,
  statusColor,
  truncateLabel,
} from "@/lib/analytics/format";
import type { AnalyticsRange, ProductPerformanceRow } from "@/lib/analytics/types";
import {
  buildReportCsv,
  buildReportSections,
  buildReportXlsx,
  triggerDownload,
} from "@/lib/report-export";
import type { ReportBundle } from "@/lib/reports/types";

interface RhythmPoint {
  bucket: string;
  label: string;
  tooltipLabel: string;
  revenue: number;
  previous: number;
  orders: number;
  movingAverage: number;
}

function RhythmTooltip({ active, payload }: TooltipContentProps) {
  const point = payload?.[0]?.payload as RhythmPoint | undefined;
  if (!active || !point) return null;

  return (
    <TooltipCard className="xl:w-64">
      <TooltipTitle>{point.tooltipLabel}</TooltipTitle>
      <TooltipRow color={CHART_COLORS.terracotta} label="Settled revenue" value={formatCurrency(point.revenue)} />
      <TooltipRow color={CHART_COLORS.neutral} label="7-day average" value={formatCurrency(point.movingAverage)} />
      <TooltipRow color={CHART_COLORS.saffronSoft} label="Paid orders" value={formatNumber(point.orders)} />
      <TooltipFooter>
        Previous period: {formatCurrency(point.previous)}. Average order value:{" "}
        {formatCurrency(point.orders > 0 ? point.revenue / point.orders : 0)}.
      </TooltipFooter>
    </TooltipCard>
  );
}

function ReportTakeaways({ bundle }: { bundle: ReportBundle }) {
  const { analytics, extras } = bundle;
  const peak = analytics.salesSeries.reduce<(typeof analytics.salesSeries)[number] | null>(
    (best, point) => (!best || point.current > best.current ? point : best),
    null,
  );
  const peakOrders = peak ? (extras.dailyOrders[peak.bucket] ?? 0) : 0;
  const leadingProduct = analytics.products[0];
  const productRevenue = analytics.products.reduce((sum, row) => sum + row.revenue, 0);
  const leadingStatus = [...analytics.orderStatuses].sort((a, b) => b.count - a.count)[0];
  const leadingCategory = analytics.categories[0];

  const cards = [
    {
      label: "Peak day",
      value: peak ? truncateLabel(peak.label, 18) : "—",
      detail: `${formatCurrency(peak?.current ?? 0)} · ${formatNumber(peakOrders)} paid orders`,
      accent: CHART_COLORS.terracotta,
    },
    {
      label: "Leading product",
      value: leadingProduct ? truncateLabel(leadingProduct.name, 22) : "No sales",
      detail: leadingProduct
        ? `${formatCurrency(leadingProduct.revenue)} · ${formatShare(
            productRevenue > 0 ? (leadingProduct.revenue / productRevenue) * 100 : 0,
          )} of tracked product revenue`
        : "Paid items will appear here after the first sale",
      accent: CHART_COLORS.saffron,
    },
    {
      label: "Order mix",
      value: leadingStatus ? leadingStatus.label : "No orders",
      detail: leadingStatus
        ? `${formatNumber(leadingStatus.count)} orders · ${formatShare(leadingStatus.share)}`
        : "No orders were created in this range",
      accent: leadingStatus ? statusColor(leadingStatus.status) : CHART_COLORS.neutral,
    },
    {
      label: "Category leader",
      value: leadingCategory ? leadingCategory.name : "No revenue",
      detail: leadingCategory
        ? `${formatCurrency(leadingCategory.revenue)} · ${formatShare(leadingCategory.share)}`
        : "Paid items will appear here after the first sale",
      accent: CHART_COLORS.saffronSoft,
    },
    {
      label: "Refund impact",
      value: formatCurrency(extras.refundedAmount),
      detail: `${formatNumber(extras.refundCount)} completed refunds in range`,
      accent: CHART_COLORS.terracottaDeep,
    },
  ];

  return (
    <section className="min-w-0 rounded-2xl border border-border bg-background p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Report highlights
          </p>
          <h2 className="mt-1 font-display text-lg text-forest sm:text-xl">
            Key takeaways for {analytics.range.label}
          </h2>
        </div>
        <p className="max-w-md text-[12px] leading-5 text-muted-foreground">
          These figures are printed here so the report can be read without hovering a chart.
        </p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => (
          <div
            key={card.label}
            className="min-w-0 rounded-xl border border-border/70 bg-surface px-3 py-3"
            style={{ borderLeft: `4px solid ${card.accent}` }}
          >
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              {card.label}
            </p>
            <p className="mt-1.5 truncate font-display text-[15px] leading-tight text-forest">
              {card.value}
            </p>
            <p className="mt-1 text-[12px] leading-5 text-muted-foreground">{card.detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function RevenueRhythmChart({ bundle }: { bundle: ReportBundle }) {
  const { analytics, extras } = bundle;
  const reduceMotion = usePrefersReducedMotion();
  const { desktop, wide } = useChartScale();

  const points = useMemo<RhythmPoint[]>(() => {
    const moving = analytics.salesSeries.map((point) => point.current);
    return analytics.salesSeries.map((point, index) => {
      const windowStart = Math.max(0, index - 6);
      const window = moving.slice(windowStart, index + 1);
      const orders = point.orders ?? extras.dailyOrders[point.bucket] ?? 0;
      return {
        bucket: point.bucket,
        label: point.label,
        tooltipLabel: point.tooltipLabel,
        revenue: point.current,
        previous: point.previous,
        orders,
        movingAverage: window.reduce((sum, value) => sum + value, 0) / window.length,
      };
    });
  }, [analytics.salesSeries, extras.dailyOrders]);

  const hasData = points.some((point) => point.revenue > 0 || point.orders > 0);
  const peak = points.reduce<RhythmPoint | undefined>(
    (best, point) => (!best || point.revenue > best.revenue ? point : best),
    undefined,
  );
  const average = points.length > 0 ? analytics.kpis.revenue.value / points.length : 0;
  const tickSize = wide ? 14 : desktop ? 13 : 12;
  const height = wide ? 340 : desktop ? 300 : 250;
  const change = analytics.kpis.revenue.change;

  const summary =
    `Daily settled revenue for ${analytics.range.label}. ` +
    `Total ${formatCurrency(analytics.kpis.revenue.value)} across ${points.length} days. ` +
    `Peak ${peak?.label ?? "—"}: ${formatCurrency(peak?.revenue ?? 0)}. ` +
    `Average per day ${formatCurrency(average)}.`;

  return (
    <ChartCard
      title="Daily revenue rhythm"
      description={`Settled revenue per UTC day in ${analytics.range.label}. The line is the rolling 7-day average; the dashed line is the daily average.`}
      summary={summary}
      footer={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground xl:text-sm">
          <span className="font-semibold text-forest">
            {formatCurrency(analytics.kpis.revenue.value)} total
          </span>
          <span>{formatNumber(points.length)} days</span>
          <span>{formatCurrency(average)} average/day</span>
          <span>
            Peak {peak?.label ?? "—"}: {formatCurrency(peak?.revenue ?? 0)}
          </span>
          {change !== null ? <span>{formatChange(change)} vs previous</span> : null}
        </div>
      }
    >
      {hasData ? (
        <div className="w-full min-w-0" style={{ height }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={points} margin={{ top: 24, right: 12, left: 0, bottom: 0 }} accessibilityLayer>
              <CartesianGrid stroke="#E9E3D8" strokeDasharray="4 4" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: tickSize, fill: "#6B6760" }}
                tickLine={false}
                axisLine={{ stroke: "#E9E3D8" }}
                minTickGap={wide ? 36 : 22}
                tickMargin={8}
              />
              <YAxis
                width={wide ? 88 : desktop ? 78 : 66}
                tick={{ fontSize: tickSize, fill: "#6B6760" }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value: number) => formatCompactCurrency(value)}
              />
              <Tooltip
                content={RhythmTooltip}
                cursor={{ fill: "rgba(48, 32, 25, 0.04)" }}
                wrapperStyle={{ outline: "none", zIndex: 20 }}
              />
              {average > 0 ? (
                <ReferenceLine
                  y={average}
                  stroke={CHART_COLORS.neutral}
                  strokeDasharray="5 5"
                  label={{
                    value: "avg/day",
                    position: "insideTopRight",
                    fill: "#6B6760",
                    fontSize: tickSize,
                  }}
                />
              ) : null}
              <Bar
                dataKey="revenue"
                name="Settled revenue"
                fill={CHART_COLORS.terracotta}
                fillOpacity={0.82}
                radius={[5, 5, 0, 0]}
                maxBarSize={wide ? 34 : 24}
                isAnimationActive={!reduceMotion}
                animationDuration={500}
              />
              <Line
                type="monotone"
                dataKey="movingAverage"
                name="7-day average"
                stroke={CHART_COLORS.terracottaDeep}
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 4, fill: CHART_COLORS.terracottaDeep }}
                isAnimationActive={!reduceMotion}
                animationDuration={550}
              />
              {peak && peak.revenue > 0 ? (
                <ReferenceDot
                  x={peak.label}
                  y={peak.revenue}
                  r={5}
                  fill={CHART_COLORS.saffronSoft}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  label={{
                    value: "peak",
                    position: "top",
                    fill: "#801B1B",
                    fontSize: tickSize,
                    fontWeight: 700,
                  }}
                />
              ) : null}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-[240px]">
          <ChartEmpty
            title="No settled revenue in this period"
            description="Daily revenue and the rolling average will appear here once a payment settles."
          />
        </div>
      )}
    </ChartCard>
  );
}

function ProductTooltip({ active, payload }: TooltipContentProps) {
  const row = payload?.[0]?.payload as ProductPerformanceRow | undefined;
  if (!active || !row) return null;

  return (
    <TooltipCard className="w-39 min-[360px]:w-47.5 min-[520px]:w-56 xl:w-60">
      <TooltipTitle>{row.name}</TooltipTitle>
      <TooltipRow color={CHART_COLORS.terracotta} label="Revenue" value={formatCurrency(row.revenue)} />
      <TooltipRow color={CHART_COLORS.saffron} label="Units sold" value={formatNumber(row.units)} />
      <TooltipFooter>Product variants are combined into a single row.</TooltipFooter>
    </TooltipCard>
  );
}

function ProductContributionChart({
  rows,
  range,
}: {
  rows: ProductPerformanceRow[];
  range: AnalyticsRange;
}) {
  const reduceMotion = usePrefersReducedMotion();
  const { desktop, wide } = useChartScale();
  const nameWidth = wide ? 176 : desktop ? 164 : 112;
  const nameLength = wide ? 24 : desktop ? 22 : 14;
  const tickSize = wide ? 14 : desktop ? 13 : 12;
  const chartHeight = Math.max(
    wide ? 310 : desktop ? 270 : 220,
    rows.length * (wide ? 52 : desktop ? 48 : 42) + (wide ? 26 : 22),
  );
  const nameByKey = new Map(rows.map((row) => [row.key, row.name]));
  const revenue = rows.reduce((sum, row) => sum + row.revenue, 0);
  const units = rows.reduce((sum, row) => sum + row.units, 0);

  const summary =
    `Product contribution for ${range.label}. ` +
    (rows.length === 0
      ? "No paid product sales in this period."
      : rows
          .map((row) => `${row.name}: ${formatNumber(row.units)} units, ${formatCurrency(row.revenue)}`)
          .join("; "));

  return (
    <ChartCard
      title="Product contribution"
      description={`Top settled products in ${range.label}. Revenue labels are printed on every bar; units and share are listed below.`}
      summary={summary}
      footer={
        rows.length > 0 ? (
          <div className="min-w-0 overflow-x-auto">
            <table className="w-full min-w-[320px] text-left text-[12px] leading-5 text-muted-foreground xl:text-[13px]">
              <thead>
                <tr className="border-b border-border/70 text-[11px] uppercase tracking-[0.1em] text-muted-foreground/80">
                  <th className="py-1.5 pr-2 font-semibold">Product</th>
                  <th className="py-1.5 pr-2 text-right font-semibold">Units</th>
                  <th className="py-1.5 pr-2 text-right font-semibold">Revenue</th>
                  <th className="py-1.5 text-right font-semibold">Share</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key} className="border-b border-border/50 last:border-b-0">
                    <td className="max-w-[150px] truncate py-1.5 pr-2 text-forest">{row.name}</td>
                    <td className="py-1.5 pr-2 text-right tabular-nums">{formatNumber(row.units)}</td>
                    <td className="py-1.5 pr-2 text-right tabular-nums">{formatCurrency(row.revenue)}</td>
                    <td className="py-1.5 text-right tabular-nums">
                      {formatShare(revenue > 0 ? (row.revenue / revenue) * 100 : 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null
      }
    >
      {rows.length === 0 ? (
        <div className="h-[220px]">
          <ChartEmpty
            title="No product sales yet"
            description="Paid order items will be ranked here as soon as the first sale settles."
          />
        </div>
      ) : (
        <div className="w-full min-w-0" style={{ height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={rows}
              layout="vertical"
              margin={{ top: 4, right: wide ? 68 : desktop ? 60 : 52, left: 0, bottom: 2 }}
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
                dataKey="revenue"
                name="Revenue"
                fill={CHART_COLORS.terracotta}
                radius={[0, 5, 5, 0]}
                maxBarSize={wide ? 26 : desktop ? 24 : 22}
                isAnimationActive={!reduceMotion}
                animationDuration={500}
              >
                <LabelList
                  dataKey="revenue"
                  position="right"
                  formatter={(value) => formatCompactCurrency(Number(value ?? 0))}
                  style={{ fontSize: tickSize, fill: "#292820", fontWeight: 600 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <p className="mt-1 text-[12px] text-muted-foreground">
            {formatNumber(units)} units across {rows.length} products · revenue labels use compact GHS.
          </p>
        </div>
      )}
    </ChartCard>
  );
}

function StatusBreakdown({
  rows,
  total,
  range,
}: {
  rows: Array<{ status: string; label: string; count: number; share: number }>;
  total: number;
  range: AnalyticsRange;
}) {
  const reduceMotion = usePrefersReducedMotion();
  const visible = rows.filter((row) => row.count > 0);
  const data = [{ name: "Orders", ...Object.fromEntries(visible.map((row) => [row.status, row.share])) }];

  function StatusTooltip({ active, payload }: TooltipContentProps) {
    const key = payload?.[0]?.dataKey as string | undefined;
    const row = visible.find((item) => item.status === key);
    if (!active || !row) return null;
    return (
      <TooltipCard>
        <TooltipTitle>{row.label}</TooltipTitle>
        <TooltipRow color={statusColor(row.status)} label="Orders" value={formatNumber(row.count)} />
        <TooltipFooter>{formatShare(row.share)} of orders created in this range.</TooltipFooter>
      </TooltipCard>
    );
  }

  const summary =
    `Order status breakdown for ${range.label}. ${formatNumber(total)} total orders. ` +
    visible.map((row) => `${row.label}: ${formatNumber(row.count)} (${formatShare(row.share)})`).join("; ");

  return (
    <ChartCard
      title="Order status breakdown"
      description={`All ${formatNumber(total)} orders created in ${range.label}, shown as a 100% share bar.`}
      summary={summary}
      footer={
        visible.length > 0 ? (
          <div className="grid gap-x-4 gap-y-1.5 min-[400px]:grid-cols-2 xl:gap-x-5">
            {visible.map((row) => (
              <div key={row.status} className="flex min-w-0 items-center justify-between gap-3 text-[13px] xl:text-sm">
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
              </div>
            ))}
          </div>
        ) : null
      }
    >
      {total === 0 ? (
        <div className="h-[180px]">
          <ChartEmpty
            title="No orders in this period"
            description="Status shares will appear here once customers start checking out."
          />
        </div>
      ) : (
        <div className="w-full min-w-0 pt-6">
          <div className="h-[84px] w-full sm:h-[96px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} layout="vertical" margin={{ top: 0, right: 4, left: 4, bottom: 0 }} accessibilityLayer>
                <XAxis type="number" domain={[0, 100]} hide />
                <YAxis type="category" dataKey="name" hide />
                <Tooltip content={StatusTooltip} wrapperStyle={{ outline: "none", zIndex: 20 }} />
                {visible.map((row) => (
                  <Bar
                    key={row.status}
                    dataKey={row.status}
                    stackId="status"
                    fill={statusColor(row.status)}
                    isAnimationActive={!reduceMotion}
                    animationDuration={500}
                  >
                    <LabelList
                      dataKey={row.status}
                      position="center"
                      formatter={(value) => {
                        const share = Number(value ?? 0);
                        return share >= 9 ? `${Math.round(share)}%` : "";
                      }}
                      style={{ fontSize: 13, fill: "#FFFFFF", fontWeight: 700 }}
                    />
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[12px] leading-5 text-muted-foreground">
            Each segment is the share of all orders created in the selected period, regardless of payment status.
          </p>
        </div>
      )}
    </ChartCard>
  );
}

type CategoryRow = { name: string; units: number; revenue: number; share: number };

function categoryColor(index: number): string {
  return CATEGORICAL_COLORS[index % CATEGORICAL_COLORS.length] ?? CHART_COLORS.saffronSoft;
}

type CategoryDatum = CategoryRow & { color: string };

function CategoryFootprint({
  rows,
  total,
  range,
}: {
  rows: CategoryRow[];
  total: number;
  range: AnalyticsRange;
}) {
  const reduceMotion = usePrefersReducedMotion();
  const ranked = useMemo(
    () => [...rows].sort((a, b) => b.revenue - a.revenue),
    [rows],
  );
  const data = useMemo<CategoryDatum[]>(
    () => ranked.map((row, index) => ({ ...row, color: categoryColor(index) })),
    [ranked],
  );
  const leader = ranked[0];
  const runnerUp = ranked[1];
  const leadGap = leader ? leader.revenue - (runnerUp?.revenue ?? 0) : 0;

  function CategoryTooltip({ active, payload }: TooltipContentProps) {
    const row = payload?.[0]?.payload as CategoryDatum | undefined;
    if (!active || !row) return null;
    const index = Math.max(
      0,
      ranked.findIndex((item) => item.name === row.name),
    );
    return (
      <TooltipCard>
        <TooltipTitle>{row.name}</TooltipTitle>
        <TooltipRow color={categoryColor(index)} label="Revenue" value={formatCurrency(row.revenue)} />
        <TooltipRow color={CHART_COLORS.neutral} label="Units sold" value={formatNumber(row.units)} />
        <TooltipFooter>{formatShare(row.share)} of paid-item revenue in this range.</TooltipFooter>
      </TooltipCard>
    );
  }

  const summary =
    `Category footprint for ${range.label}. Total ${formatCurrency(total)}. ` +
    ranked.map((row) => `${row.name}: ${formatCurrency(row.revenue)} (${formatShare(row.share)})`).join("; ");

  return (
    <ChartCard
      title="Category footprint"
      description={`Revenue wheel for ${range.label}. Ring segments show each category's share; the leader card and ranked list print every value.`}
      summary={summary}
      footer={
        ranked.length > 0 ? (
          <div className="grid gap-2 min-[520px]:grid-cols-2">
            {ranked.map((row, index) => {
              const color = categoryColor(index);
              return (
                <div
                  key={row.name}
                  className="min-w-0 rounded-xl border border-border/70 bg-surface px-3 py-2"
                  style={{ borderLeft: `4px solid ${color}` }}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                      style={{ backgroundColor: color }}
                    >
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-baseline justify-between gap-2">
                        <span className="truncate font-semibold text-forest">{row.name}</span>
                        <span className="shrink-0 font-bold tabular-nums text-forest">
                          {formatShare(row.share)}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-background">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, Math.max(0, row.share))}%`,
                            backgroundColor: color,
                          }}
                        />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 text-[12px] text-muted-foreground">
                        <span className="tabular-nums">{formatCurrency(row.revenue)}</span>
                        <span className="tabular-nums">{formatNumber(row.units)} units</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null
      }
    >
      {ranked.length === 0 || total === 0 ? (
        <div className="h-[240px] xl:h-[280px]">
          <ChartEmpty
            title="No category revenue yet"
            description="The revenue wheel will appear here once paid order items include products."
          />
        </div>
      ) : (
        <div>
          <div className="flex flex-col items-center gap-4 lg:flex-row lg:items-center lg:gap-5">
            <div className="relative h-[220px] w-full max-w-[260px] shrink-0 sm:h-[240px] sm:w-[240px] lg:h-[260px] lg:w-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="revenue"
                    nameKey="name"
                    innerRadius="63%"
                    outerRadius="88%"
                    paddingAngle={3}
                    cornerRadius={6}
                    startAngle={90}
                    endAngle={-270}
                    stroke={'#F3EEE8'}
                    strokeWidth={3}
                    isAnimationActive={!reduceMotion}
                    animationDuration={550}
                  >
                    {data.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={CategoryTooltip} wrapperStyle={{ outline: "none", zIndex: 20 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Tracked revenue
                </span>
                <span className="mt-0.5 font-display text-xl font-bold text-forest xl:text-2xl">
                  {formatCompactCurrency(total)}
                </span>
                <span className="mt-1 text-[12px] text-muted-foreground">
                  {ranked.length} {ranked.length === 1 ? "category" : "categories"}
                </span>
              </div>
            </div>

            {leader ? (
              <div
                className="min-w-0 flex-1 rounded-2xl border border-border/70 bg-background p-4"
                style={{ borderLeft: `5px solid ${categoryColor(0)}` }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-white"
                    style={{ backgroundColor: categoryColor(0) }}
                  >
                    Top category
                  </span>
                  <span className="text-[12px] text-muted-foreground">
                    {formatShare(leader.share)} of paid-item revenue
                  </span>
                </div>
                <p className="mt-2 truncate font-display text-xl text-forest xl:text-2xl">
                  {leader.name}
                </p>
                <p
                  className="mt-1 font-display text-2xl font-bold tabular-nums xl:text-3xl"
                  style={{ color: categoryColor(0) }}
                >
                  {formatCurrency(leader.revenue)}
                </p>
                <p className="mt-1 text-[12px] leading-5 text-muted-foreground">
                  {runnerUp
                    ? `${formatNumber(leader.units)} units · ${formatCurrency(leadGap)} ahead of ${truncateLabel(runnerUp.name, 18)}`
                    : `${formatNumber(leader.units)} units · the only category with revenue in this range`}
                </p>
                <p className="mt-2 text-[12px] leading-5 text-muted-foreground/80">
                  Ring segments and the ranked cards use the same settled revenue total.
                </p>
              </div>
            ) : null}
          </div>
          <p className="mt-3 text-[12px] leading-5 text-muted-foreground">
            Categories reflect each product&apos;s current category; historical category changes are not stored on order items.
          </p>
        </div>
      )}
    </ChartCard>
  );
}

export function ReportExportActions({
  bundle,
  canExport,
}: {
  bundle: ReportBundle;
  canExport: boolean;
}) {
  const options = useMemo(
    () => ({
      title: "Melo's Spices — Sales Report",
      rangeLabel: bundle.analytics.range.label,
      generatedAt: bundle.analytics.generatedAt,
      sections: buildReportSections(bundle),
    }),
    [bundle],
  );
  const filenameBase = `melos-spices-report-${bundle.analytics.range.days}d-${bundle.analytics.range.to.slice(0, 10)}`;

  if (!canExport) return null;

  function exportCsv() {
    triggerDownload(
      new Blob([buildReportCsv(options)], { type: "text/csv;charset=utf-8;" }),
      `${filenameBase}.csv`,
    );
  }

  function exportExcel() {
    triggerDownload(buildReportXlsx(options), `${filenameBase}.xlsx`);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={exportCsv}
        className="rounded-full border border-border bg-surface px-3 py-1.5 text-[13px] font-semibold text-forest transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        Export CSV
      </button>
      <button
        type="button"
        onClick={exportExcel}
        className="rounded-full bg-forest px-3 py-1.5 text-[13px] font-semibold text-cream transition-colors hover:bg-forest/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        Export Excel
      </button>
    </div>
  );
}

export function ReportsDashboard({ bundle }: { bundle: ReportBundle }) {
  const { analytics } = bundle;

  return (
    <div className="mt-5 space-y-5">
      <ReportTakeaways bundle={bundle} />
      <RevenueRhythmChart bundle={bundle} />
      <ProductContributionChart rows={analytics.products} range={analytics.range} />
      <div className="grid gap-5 xl:grid-cols-2">
        <StatusBreakdown
          rows={analytics.orderStatuses}
          total={analytics.orderTotal}
          range={analytics.range}
        />
        <CategoryFootprint
          rows={analytics.categories}
          total={analytics.categoryTotal}
          range={analytics.range}
        />
      </div>
      <InventoryHealthChart inventory={analytics.inventory} />
    </div>
  );
}
