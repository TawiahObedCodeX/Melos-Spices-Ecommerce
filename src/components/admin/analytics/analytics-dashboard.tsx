"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { cn, formatDateTime } from "@/lib/utils";
import { formatCurrency, formatNumber } from "@/lib/analytics/format";
import type {
  AnalyticsData,
  AnalyticsFilters,
  AnalyticsGranularity,
  AnalyticsPreset,
  ProductDirection,
  ProductMetric,
} from "@/lib/analytics/types";
import { AnalyticsFilterBar } from "./filter-bar";
import { KpiCard, KpiGrid } from "./kpi-card";
import { SalesChart } from "./sales-chart";
import { ProductsChart } from "./products-chart";
import { OrdersDonut } from "./orders-donut";
import { CategoryRevenueChart } from "./category-chart";

function queryKey(filters: AnalyticsFilters): string {
  return JSON.stringify([
    filters.preset,
    filters.from ?? "",
    filters.to ?? "",
    filters.granularity,
    filters.productSort,
    filters.productDirection,
  ]);
}

function toSearchParams(filters: AnalyticsFilters): URLSearchParams {
  const params = new URLSearchParams();
  params.set("preset", filters.preset);
  if (filters.preset === "custom" && filters.from && filters.to) {
    params.set("from", filters.from);
    params.set("to", filters.to);
  }
  params.set("granularity", filters.granularity);
  params.set("productSort", filters.productSort);
  params.set("productDirection", filters.productDirection);
  return params;
}

function replaceUrl(filters: AnalyticsFilters) {
  const url = `${window.location.pathname}?${toSearchParams(filters).toString()}`;
  window.history.replaceState(null, "", url);
}

export function AnalyticsDashboard({
  initialData,
  initialFilters,
  initialError,
  maxDate,
}: {
  initialData: AnalyticsData | null;
  initialFilters: AnalyticsFilters;
  initialError: string | null;
  maxDate: string;
}) {
  const [filters, setFilters] = useState<AnalyticsFilters>(initialFilters);
  const [data, setData] = useState<AnalyticsData | null>(initialData);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const abortRef = useRef<AbortController | null>(null);
  const loadedKeyRef = useRef<string | null>(initialData ? queryKey(initialFilters) : null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const load = useCallback(async (next: AnalyticsFilters, force = false) => {
    const key = queryKey(next);
    if (!force && key === loadedKeyRef.current) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin/analytics?${toSearchParams(next).toString()}`, {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      const body = (await response.json().catch(() => null)) as
        | AnalyticsData
        | { error?: string }
        | null;

      if (!response.ok) {
        const message =
          body && typeof body === "object" && "error" in body && typeof body.error === "string"
            ? body.error
            : "Analytics could not be loaded. Please try again.";
        throw new Error(message);
      }
      if (!body || typeof body !== "object" || !("kpis" in body) || !("range" in body)) {
        throw new Error("The analytics response was not in the expected format.");
      }

      setData(body as AnalyticsData);
      loadedKeyRef.current = key;
      replaceUrl(next);
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      if (caught instanceof Error && caught.name === "AbortError") return;
      setError(
        caught instanceof Error
          ? caught.message
          : "Analytics could not be loaded. Please try again.",
      );
    } finally {
      if (abortRef.current === controller) {
        setIsLoading(false);
        abortRef.current = null;
      }
    }
  }, []);

  function applyPatch(patch: Partial<AnalyticsFilters>) {
    const next = { ...filters, ...patch };
    setFilters(next);
    void load(next);
  }

  function handlePreset(preset: AnalyticsPreset) {
    if (preset === "custom") {
      setFilters((current) => ({ ...current, preset: "custom" }));
      return;
    }
    applyPatch({ preset, from: undefined, to: undefined });
  }

  function handleGranularity(granularity: AnalyticsGranularity) {
    applyPatch({ granularity });
  }

  function handleProductMetric(productSort: ProductMetric) {
    applyPatch({ productSort });
  }

  function handleProductDirection(productDirection: ProductDirection) {
    applyPatch({ productDirection });
  }

  function handleCustomApply(from: string, to: string) {
    applyPatch({ preset: "custom", from, to });
  }

  function retry() {
    void load(filters, true);
  }

  return (
    <div className="space-y-4 xl:space-y-5 2xl:space-y-6">
      <AnalyticsFilterBar
        preset={filters.preset}
        granularity={filters.granularity}
        range={data?.range ?? null}
        maxDate={maxDate}
        isLoading={isLoading}
        onPresetChange={handlePreset}
        onGranularityChange={handleGranularity}
        onCustomApply={handleCustomApply}
      />

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error/30 bg-error/5 px-4 py-3 text-sm text-error"
        >
          <div className="min-w-0">
            <p className="font-semibold">Analytics could not be refreshed</p>
            <p className="mt-0.5 text-sm leading-5 opacity-90">
              {data ? "The last loaded figures are still shown below. " : null}
              {error}
            </p>
          </div>
          <button
            type="button"
            onClick={retry}
            disabled={isLoading}
            className="shrink-0 rounded-full border border-error/40 px-3 py-1.5 text-[13px] font-semibold transition-colors hover:bg-error/10 disabled:opacity-50"
          >
            {isLoading ? "Retrying…" : "Try again"}
          </button>
        </div>
      ) : null}

      {data ? (
        <>
          <KpiGrid>
            <KpiCard
              label="Total revenue"
              value={formatCurrency(data.kpis.revenue.value)}
              metric={data.kpis.revenue}
              icon="revenue"
              comparisonLabel={data.range.comparisonLabel}
              description="Settled payments, refunds excluded"
            />
            <KpiCard
              label="Total orders"
              value={formatNumber(data.kpis.orders.value)}
              metric={data.kpis.orders}
              icon="orders"
              comparisonLabel={data.range.comparisonLabel}
              description="Paid orders placed in the period"
            />
            <KpiCard
              label="Products sold"
              value={formatNumber(data.kpis.productsSold.value)}
              metric={data.kpis.productsSold}
              icon="products"
              comparisonLabel={data.range.comparisonLabel}
              description="Units across paid order items"
            />
            <KpiCard
              label="Average order value"
              value={formatCurrency(data.kpis.averageOrderValue.value)}
              metric={data.kpis.averageOrderValue}
              icon="aov"
              comparisonLabel={data.range.comparisonLabel}
              description="Revenue ÷ paid orders"
            />
          </KpiGrid>

          <div className={cn("space-y-4 transition-opacity xl:space-y-5 2xl:space-y-6", isLoading && "opacity-[0.82]")}>
            <SalesChart
              data={data.salesSeries}
              range={data.range}
              currentTotal={data.kpis.revenue.value}
              previousTotal={data.kpis.revenue.previous}
            />

            <div className="grid gap-4 xl:grid-cols-2 xl:gap-5 2xl:gap-6">
              <ProductsChart
                rows={data.products}
                range={data.range}
                metric={filters.productSort}
                direction={filters.productDirection}
                onMetricChange={handleProductMetric}
                onDirectionChange={handleProductDirection}
              />
              <OrdersDonut
                rows={data.orderStatuses}
                total={data.orderTotal}
                range={data.range}
              />
            </div>

            <CategoryRevenueChart
              rows={data.categories}
              total={data.categoryTotal}
              range={data.range}
            />

            <footer className="flex flex-wrap items-center justify-between gap-2 px-1.5 pt-1.5 text-[13px] leading-5 text-muted-foreground xl:px-2 2xl:text-sm">
              <p>
                Revenue uses settled payments only. Cancelled, failed and refunded orders are
                excluded; cancelled and refunded orders still appear in the status distribution.
              </p>
              <p className="tabular-nums">
                Last refreshed {formatDateTime(data.generatedAt)} ·{" "}
                <Link href="/admin/reports" className="underline underline-offset-2 hover:text-forest">
                  Detailed reports
                </Link>
              </p>
            </footer>
          </div>
        </>
      ) : (
        <div className="surface-card flex flex-col items-center justify-center px-6 py-20 text-center">
          <span aria-hidden="true" className="mb-4 h-1 w-10 rounded-full bg-primary/70" />
          <h2 className="font-display text-xl text-forest">Analytics is temporarily unavailable</h2>
          <p className="mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">
            {error ?? "The dashboard could not load its figures. Please try again."}
          </p>
          <button
            type="button"
            onClick={retry}
            disabled={isLoading}
            className="mt-5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-cream transition-colors hover:bg-primary-700 disabled:opacity-50"
          >
            {isLoading ? "Loading…" : "Retry"}
          </button>
        </div>
      )}
    </div>
  );
}

/** Server-rendered skeleton used while a filtered dashboard is streaming in. */
export function AnalyticsDashboardSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="surface-card h-[68px] animate-pulse bg-sand/40" />
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="surface-card h-[150px] p-5">
            <div className="skeleton h-2.5 w-24 rounded-full" />
            <div className="skeleton mt-4 h-8 w-32 rounded-lg" />
            <div className="skeleton mt-4 h-5 w-28 rounded-full" />
          </div>
        ))}
      </div>
      <div className="surface-card h-[390px] p-5">
        <div className="skeleton h-4 w-40 rounded-full" />
        <div className="skeleton mt-2 h-3 w-64 max-w-full rounded-full" />
        <div className="skeleton mt-6 h-[280px] w-full rounded-xl" />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index} className="surface-card h-[360px] p-5">
            <div className="skeleton h-4 w-40 rounded-full" />
            <div className="skeleton mt-2 h-3 w-56 max-w-full rounded-full" />
            <div className="skeleton mt-6 h-[260px] w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}
