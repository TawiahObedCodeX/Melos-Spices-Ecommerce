"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download } from "lucide-react";
import { cn, formatDateTime } from "@/lib/utils";
import { formatCurrency, formatNumber } from "@/lib/analytics/format";
import type { AnalyticsData, AnalyticsFilters, AnalyticsGranularity, AnalyticsPreset, ProductDirection, ProductMetric } from "@/lib/analytics/types";
import { AnalyticsFilterBar } from "./filter-bar";
import { KpiCard, KpiGrid } from "./kpi-card";
import { SalesChart } from "./sales-chart";
import { ProductsChart } from "./products-chart";
import { OrdersDonut } from "./orders-donut";
import { CategoryRevenueChart } from "./category-chart";
import { InventoryHealthChart } from "./inventory-health-chart";

function queryKey(filters: AnalyticsFilters): string {
  return JSON.stringify([filters.preset, filters.from ?? "", filters.to ?? "", filters.granularity, filters.productSort, filters.productDirection]);
}
function toSearchParams(filters: AnalyticsFilters): URLSearchParams {
  const params = new URLSearchParams();
  params.set("preset", filters.preset);
  if (filters.preset === "custom" && filters.from && filters.to) { params.set("from", filters.from); params.set("to", filters.to); }
  params.set("granularity", filters.granularity);
  params.set("productSort", filters.productSort);
  params.set("productDirection", filters.productDirection);
  return params;
}
function toUrl(filters: AnalyticsFilters): string { const q = toSearchParams(filters).toString(); return `/admin/analytics${q ? `?${q}` : ""}`; }
function escapeCsv(value: string | number): string { const s = String(value); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }

function downloadCsv(data: AnalyticsData) {
  const lines: string[] = [];
  lines.push("Melo's Spices Analytics Export");
  lines.push(`Period,${escapeCsv(data.range.label)}`);
  lines.push(`Comparison,${escapeCsv(data.range.comparisonLabel)}`);
  lines.push(`Generated at,${escapeCsv(data.generatedAt)}`);
  lines.push("");
  lines.push("KPI,Value,Previous,Change %");
  lines.push(["Revenue (GHS)", data.kpis.revenue.value, data.kpis.revenue.previous, data.kpis.revenue.change ?? ""].map(escapeCsv).join(","));
  lines.push(["Orders", data.kpis.orders.value, data.kpis.orders.previous, data.kpis.orders.change ?? ""].map(escapeCsv).join(","));
  lines.push(["Products sold", data.kpis.productsSold.value, data.kpis.productsSold.previous, data.kpis.productsSold.change ?? ""].map(escapeCsv).join(","));
  lines.push(["Average order value (GHS)", data.kpis.averageOrderValue.value, data.kpis.averageOrderValue.previous, data.kpis.averageOrderValue.change ?? ""].map(escapeCsv).join(","));
  lines.push("");
  lines.push("Revenue series");
  lines.push("Bucket,Revenue (GHS),Orders,Previous revenue (GHS),Previous orders");
  for (const p of data.salesSeries) lines.push([p.tooltipLabel, p.current, p.orders, p.previous, p.previousOrders].map(escapeCsv).join(","));
  lines.push("");
  lines.push("Products");
  lines.push("Product,Units sold,Revenue (GHS)");
  for (const p of data.products) lines.push([p.name, p.units, p.revenue].map(escapeCsv).join(","));
  lines.push("");
  lines.push("Order status distribution");
  lines.push("Status,Orders,Share %");
  for (const s of data.orderStatuses) lines.push([s.label, s.count, s.share].map(escapeCsv).join(","));
  lines.push("");
  lines.push("Revenue by category");
  lines.push("Category,Units sold,Revenue (GHS),Share %");
  for (const c of data.categories) lines.push([c.name, c.units, c.revenue, c.share].map(escapeCsv).join(","));
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `melos-analytics-${data.range.from.slice(0, 10)}-to-${data.range.to.slice(0, 10)}.csv`; a.click();
  URL.revokeObjectURL(url);
}

export function AnalyticsDashboard({ initialData, initialFilters, initialError, maxDate }: { initialData: AnalyticsData | null; initialFilters: AnalyticsFilters; initialError: string | null; maxDate: string; }) {
  const [filters, setFilters] = useState<AnalyticsFilters>(initialFilters);
  const [data, setData] = useState<AnalyticsData | null>(initialData);
  const [error, setError] = useState<string | null>(initialError);
  const [isLoading, setIsLoading] = useState(false);
  const requestRef = useRef(0);
  const activeKeyRef = useRef(queryKey(initialFilters));

  const fetchAnalytics = useCallback(async (next: AnalyticsFilters) => {
    const requestId = ++requestRef.current;
    setIsLoading(true); setError(null);
    try {
      const response = await fetch(`/api/admin/analytics?${toSearchParams(next).toString()}`, { method: "GET", credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" } });
      const payload = (await response.json().catch(() => null)) as AnalyticsData | { error?: string } | null;
      if (requestId !== requestRef.current) return;
      if (!response.ok || !payload || !("kpis" in payload)) { setError((payload && "error" in payload && typeof payload.error === "string") ? payload.error : "The dashboard could not load these figures."); return; }
      setData(payload); setError(null);
    } catch { if (requestId !== requestRef.current) return; setError("We could not reach the analytics service. Check your connection and try again."); }
    finally { if (requestId === requestRef.current) setIsLoading(false); }
  }, []);

  const applyFilters = useCallback((patch: Partial<AnalyticsFilters>) => {
    const next: AnalyticsFilters = { ...filters, ...patch };
    if (queryKey(next) === queryKey(filters)) return;
    setFilters(next); activeKeyRef.current = queryKey(next); window.history.replaceState(null, "", toUrl(next)); void fetchAnalytics(next);
  }, [fetchAnalytics, filters]);

  useEffect(() => {
    function onPopState() {
      const params = new URLSearchParams(window.location.search);
      const next: AnalyticsFilters = { preset: (params.get("preset") as AnalyticsPreset) ?? "last30", from: params.get("from") ?? undefined, to: params.get("to") ?? undefined, granularity: (params.get("granularity") as AnalyticsGranularity) ?? "auto", productSort: (params.get("productSort") as ProductMetric) ?? "revenue", productDirection: (params.get("productDirection") as ProductDirection) ?? "top" };
      const nextKey = queryKey(next); if (nextKey === activeKeyRef.current) return; setFilters(next); activeKeyRef.current = nextKey; void fetchAnalytics(next);
    }
    window.addEventListener("popstate", onPopState); return () => window.removeEventListener("popstate", onPopState);
  }, [fetchAnalytics]);

  const handlePresetChange = (preset: AnalyticsPreset) => { if (preset === "custom") { setFilters((c) => ({ ...c, preset: "custom" })); return; } applyFilters({ preset, from: undefined, to: undefined }); };

  const range = data?.range ?? null;
  const insights = useMemo(() => {
    if (!data) return [] as string[];
    const topProduct = data.products[0]; const topCategory = data.categories[0];
    const pending = data.orderStatuses.find((s) => s.status === "PENDING_PAYMENT")?.count ?? 0;
    const delivered = data.orderStatuses.find((s) => s.status === "DELIVERED")?.count ?? 0;
    const items: string[] = [];
    if (topProduct) items.push(`Top product: ${topProduct.name} (${formatCurrency(topProduct.revenue)}, ${formatNumber(topProduct.units)} sold).`);
    if (topCategory) items.push(`Leading category: ${topCategory.name} (${formatCurrency(topCategory.revenue)}, ${topCategory.share}% of paid-item revenue).`);
    if (data.orderTotal > 0) items.push(`Delivered orders: ${formatNumber(delivered)} of ${formatNumber(data.orderTotal)} created in this period.`);
    if (pending > 0) items.push(`${formatNumber(pending)} order${pending === 1 ? "" : "s"} still pending payment.`);
    if (data.inventory.lowStock + data.inventory.outOfStock > 0) items.push(`${formatNumber(data.inventory.lowStock + data.inventory.outOfStock)} variant(s) need stock attention.`);
    return items.slice(0, 4);
  }, [data]);

  return (
    <div className="space-y-5 xl:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Performance overview</p>
          <p className="mt-1 max-w-2xl text-[13px] leading-6 text-muted-foreground">Revenue, order and product metrics use settled payments (paid orders, excluding cancelled/refunded/failed). Order distribution counts orders created in the selected period.</p>
        </div>
        <div className="flex items-center gap-2">
          {data ? <button type="button" onClick={() => downloadCsv(data)} className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-[13px] font-medium text-forest transition-colors hover:border-primary/25 hover:text-primary"><Download className="h-4 w-4" /> Export CSV</button> : null}
          <div className="hidden items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-[12px] text-muted-foreground sm:inline-flex"><span className={cn("h-1.5 w-1.5 rounded-full", isLoading ? "animate-pulse bg-[#D6A34A]" : "bg-[#5E7A5A]")} aria-hidden="true" />{isLoading ? "Updating" : "Live"}</div>
        </div>
      </div>

      <AnalyticsFilterBar preset={filters.preset} granularity={filters.granularity} range={range} maxDate={maxDate} isLoading={isLoading} onPresetChange={handlePresetChange} onGranularityChange={(granularity) => applyFilters({ granularity })} onCustomApply={(from, to) => applyFilters({ preset: "custom", from, to })} />

      {error ? <div className="rounded-2xl border border-error/20 bg-error/5 px-4 py-3 text-sm text-error" role="status" aria-live="polite">{error}</div> : null}

      <div className={cn("space-y-5 transition-opacity xl:space-y-6", isLoading && data ? "opacity-70" : "opacity-100")}>
        {data ? (
          <>
            <KpiGrid>
              <KpiCard label="Total revenue" value={formatCurrency(data.kpis.revenue.value)} metric={data.kpis.revenue} icon="revenue" comparisonLabel={data.range.comparisonLabel} description="Settled paid orders" />
              <KpiCard label="Total orders" value={formatNumber(data.kpis.orders.value)} metric={data.kpis.orders} icon="orders" comparisonLabel={data.range.comparisonLabel} description="Paid, non-cancelled/refunded" />
              <KpiCard label="Products sold" value={formatNumber(data.kpis.productsSold.value)} metric={data.kpis.productsSold} icon="products" comparisonLabel={data.range.comparisonLabel} description="Units in settled orders" />
              <KpiCard label="Average order value" value={formatCurrency(data.kpis.averageOrderValue.value)} metric={data.kpis.averageOrderValue} icon="aov" comparisonLabel={data.range.comparisonLabel} description="Revenue / paid orders" />
            </KpiGrid>

            <SalesChart data={data.salesSeries} range={data.range} currentTotal={data.salesTotalCurrent} previousTotal={data.salesTotalPrevious} />

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
              <ProductsChart rows={data.products} range={data.range} metric={filters.productSort} direction={filters.productDirection} onMetricChange={(productSort) => applyFilters({ productSort })} onDirectionChange={(productDirection) => applyFilters({ productDirection })} />
              <OrdersDonut rows={data.orderStatuses} total={data.orderTotal} range={data.range} />
            </div>

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
              <CategoryRevenueChart rows={data.categories} total={data.categoryTotal} range={data.range} />
              <InventoryHealthChart inventory={data.inventory} />
            </div>

            {insights.length > 0 ? (
              <section className="rounded-2xl border border-border bg-surface p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Key insights</p>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {insights.map((item) => (<li key={item} className="flex gap-2 text-[13px] leading-6 text-muted-foreground"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" aria-hidden="true" /><span>{item}</span></li>))}
                </ul>
              </section>
            ) : null}

            <p className="text-[12px] text-muted-foreground">Showing <span className="font-medium text-forest">{data.range.label}</span> vs <span className="font-medium text-forest">{data.range.comparisonLabel}</span>. Updated {formatDateTime(data.generatedAt)}.</p>
          </>
        ) : (
          <div className="surface-card px-6 py-16 text-center"><p className="font-display text-xl text-forest">Analytics is unavailable right now</p><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">The dashboard could not load its figures. Refresh the page, or try again in a moment.</p></div>
        )}
      </div>
    </div>
  );
}
