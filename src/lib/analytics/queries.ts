import "server-only";
import { db } from "@/lib/db";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/lib/constants";
import { PRODUCT_CHART_LIMIT } from "./config";
import {
  formatBucketLabel,
  formatBucketTooltip,
  generateBucketStarts,
  resolveAnalyticsRange,
  serializeAnalyticsRange,
} from "./date-range";
import type {
  AnalyticsData,
  AnalyticsFilters,
  CategoryRevenueRow,
  KpiMetric,
  OrderStatusRow,
  ProductPerformanceRow,
  SalesPoint,
} from "./types";

/**
 * Revenue eligibility.
 *
 * A sale counts when the payment actually settled and the order is not in a
 * terminal cancelled/refunded state. Orders that were never paid, that failed,
 * that were cancelled, or that were fully refunded are excluded everywhere so
 * the same order can never be counted twice. Revenue is always grouped by
 * `paidAt`, which is stamped once by the payment settlement flow.
 */
function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function roundOne(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

function makeMetric(value: number, previous: number): KpiMetric {
  const change = previous > 0 ? ((value - previous) / previous) * 100 : null;
  return {
    value,
    previous,
    change: change === null ? null : roundOne(change),
  };
}

function buildSeries(
  rows: ReadonlyArray<{
    bucket: Date;
    current: number;
    previous: number;
    current_orders: number;
    previous_orders: number;
  }>,
  from: Date,
  to: Date,
  previousFrom: Date,
  previousTo: Date,
  bucket: AnalyticsData["range"]["bucket"],
): SalesPoint[] {
  const byBucket = new Map(rows.map((row) => [row.bucket.toISOString(), row]));
  const currentBuckets = generateBucketStarts(from, to, bucket);
  const previousBuckets = generateBucketStarts(previousFrom, previousTo, bucket);
  const previousValues = previousBuckets.map((start) => byBucket.get(start.toISOString())?.previous ?? 0);
  const previousOrders = previousBuckets.map((start) => byBucket.get(start.toISOString())?.previous_orders ?? 0);

  return currentBuckets.map((start, index) => {
    const key = start.toISOString();
    const row = byBucket.get(key);
    return {
      bucket: key,
      label: formatBucketLabel(start, bucket),
      tooltipLabel: formatBucketTooltip(start, bucket),
      current: roundCurrency(row?.current ?? 0),
      previous: roundCurrency(previousValues[index] ?? 0),
      orders: row?.current_orders ?? 0,
      previousOrders: previousOrders[index] ?? 0,
    };
  });
}

export async function getAnalytics(
  filters: AnalyticsFilters,
  now: Date = new Date(),
): Promise<AnalyticsData> {
  const range = resolveAnalyticsRange(filters, now);

  const from = range.from.toISOString();
  const to = range.to.toISOString();
  const previousFrom = range.previousFrom.toISOString();
  const previousTo = range.previousTo.toISOString();
  const sortDirection = filters.productDirection === "top" ? "desc" : "asc";

  const results = await Promise.all([
      db.query(
        db.raw.sql`
          SELECT
            COALESCE(SUM(CASE
              WHEN "paidAt" >= ${from}::timestamptz AND "paidAt" < ${to}::timestamptz
              THEN "grandTotal" ELSE 0 END), 0)::float8 AS current_revenue,
            COALESCE(SUM(CASE
              WHEN "paidAt" >= ${previousFrom}::timestamptz AND "paidAt" < ${previousTo}::timestamptz
              THEN "grandTotal" ELSE 0 END), 0)::float8 AS previous_revenue,
            COUNT(CASE
              WHEN "paidAt" >= ${from}::timestamptz AND "paidAt" < ${to}::timestamptz
              THEN 1 END)::int4 AS current_orders,
            COUNT(CASE
              WHEN "paidAt" >= ${previousFrom}::timestamptz AND "paidAt" < ${previousTo}::timestamptz
              THEN 1 END)::int4 AS previous_orders
          FROM "Order" o
          WHERE o."paymentStatus" = 'SUCCEEDED'
            AND o."status" NOT IN ('CANCELLED', 'REFUNDED', 'FAILED')
            AND o."paidAt" >= ${previousFrom}::timestamptz
            AND o."paidAt" < ${to}::timestamptz
        `.returnsRow({
          current_revenue: "pg/float8@1",
          previous_revenue: "pg/float8@1",
          current_orders: "pg/int4@1",
          previous_orders: "pg/int4@1",
        }).build(),
      ),
      db.query(
        db.raw.sql`
          SELECT
            COALESCE(SUM(CASE
              WHEN o."paidAt" >= ${from}::timestamptz AND o."paidAt" < ${to}::timestamptz
              THEN oi."quantity" ELSE 0 END), 0)::int4 AS current_units,
            COALESCE(SUM(CASE
              WHEN o."paidAt" >= ${previousFrom}::timestamptz AND o."paidAt" < ${previousTo}::timestamptz
              THEN oi."quantity" ELSE 0 END), 0)::int4 AS previous_units
          FROM "OrderItem" oi
          JOIN "Order" o ON o."id" = oi."orderId"
          WHERE o."paymentStatus" = 'SUCCEEDED'
            AND o."status" NOT IN ('CANCELLED', 'REFUNDED', 'FAILED')
            AND o."paidAt" >= ${previousFrom}::timestamptz
            AND o."paidAt" < ${to}::timestamptz
        `.returnsRow({
          current_units: "pg/int4@1",
          previous_units: "pg/int4@1",
        }).build(),
      ),
      db.query(
        db.raw.sql`
          SELECT
            to_char(
              date_trunc(${range.bucket}, "paidAt" AT TIME ZONE 'UTC'),
              'YYYY-MM-DD"T"HH24:MI:SS"Z"'
            ) AS bucket,
            COALESCE(SUM(CASE
              WHEN "paidAt" >= ${from}::timestamptz AND "paidAt" < ${to}::timestamptz
              THEN "grandTotal" ELSE 0 END), 0)::float8 AS current,
            COALESCE(SUM(CASE
              WHEN "paidAt" >= ${previousFrom}::timestamptz AND "paidAt" < ${previousTo}::timestamptz
              THEN "grandTotal" ELSE 0 END), 0)::float8 AS previous,
            COUNT(CASE
              WHEN "paidAt" >= ${from}::timestamptz AND "paidAt" < ${to}::timestamptz
              THEN 1 END)::int4 AS current_orders,
            COUNT(CASE
              WHEN "paidAt" >= ${previousFrom}::timestamptz AND "paidAt" < ${previousTo}::timestamptz
              THEN 1 END)::int4 AS previous_orders
          FROM "Order" o
          WHERE o."paymentStatus" = 'SUCCEEDED'
            AND o."status" NOT IN ('CANCELLED', 'REFUNDED', 'FAILED')
            AND o."paidAt" >= ${previousFrom}::timestamptz
            AND o."paidAt" < ${to}::timestamptz
          GROUP BY 1
          ORDER BY 1
        `.returnsRow({
          bucket: "pg/text@1",
          current: "pg/float8@1",
          previous: "pg/float8@1",
          current_orders: "pg/int4@1",
          previous_orders: "pg/int4@1",
        }).build(),
      ),
      db.query(
        db.raw.sql`
          SELECT
            COALESCE('id:' || oi."productId", 'name:' || oi."productName")::text AS product_key,
            MAX(oi."productName")::text AS product_name,
            COALESCE(SUM(oi."quantity"), 0)::int4 AS units,
            COALESCE(SUM(oi."lineTotal"), 0)::float8 AS revenue
          FROM "OrderItem" oi
          JOIN "Order" o ON o."id" = oi."orderId"
          WHERE o."paymentStatus" = 'SUCCEEDED'
            AND o."status" NOT IN ('CANCELLED', 'REFUNDED', 'FAILED')
            AND o."paidAt" >= ${from}::timestamptz
            AND o."paidAt" < ${to}::timestamptz
          GROUP BY 1
          ORDER BY
            CASE WHEN ${filters.productSort} = 'units' AND ${sortDirection} = 'desc'
              THEN SUM(oi."quantity") END DESC NULLS LAST,
            CASE WHEN ${filters.productSort} = 'units' AND ${sortDirection} = 'asc'
              THEN SUM(oi."quantity") END ASC NULLS LAST,
            CASE WHEN ${filters.productSort} = 'revenue' AND ${sortDirection} = 'desc'
              THEN SUM(oi."lineTotal") END DESC NULLS LAST,
            CASE WHEN ${filters.productSort} = 'revenue' AND ${sortDirection} = 'asc'
              THEN SUM(oi."lineTotal") END ASC NULLS LAST,
            SUM(oi."lineTotal") DESC
          LIMIT ${PRODUCT_CHART_LIMIT}
        `.returnsRow({
          product_key: "pg/text@1",
          product_name: "pg/text@1",
          units: "pg/int4@1",
          revenue: "pg/float8@1",
        }).build(),
      ),
      db.query(
        db.raw.sql`
          SELECT "status"::text AS status, COUNT(*)::int4 AS count
          FROM "Order"
          WHERE "createdAt" >= ${from}::timestamptz
            AND "createdAt" < ${to}::timestamptz
          GROUP BY 1
          ORDER BY 2 DESC, 1 ASC
        `.returnsRow({
          status: "pg/text@1",
          count: "pg/int4@1",
        }).build(),
      ),
      db.query(
        db.raw.sql`
          SELECT
            COALESCE(c."name", 'Uncategorised')::text AS name,
            COALESCE(SUM(oi."quantity"), 0)::int4 AS units,
            COALESCE(SUM(oi."lineTotal"), 0)::float8 AS revenue
          FROM "OrderItem" oi
          JOIN "Order" o ON o."id" = oi."orderId"
          LEFT JOIN "Product" p ON p."id" = oi."productId"
          LEFT JOIN "ProductCategory" c ON c."id" = p."categoryId"
          WHERE o."paymentStatus" = 'SUCCEEDED'
            AND o."status" NOT IN ('CANCELLED', 'REFUNDED', 'FAILED')
            AND o."paidAt" >= ${from}::timestamptz
            AND o."paidAt" < ${to}::timestamptz
          GROUP BY 1
          ORDER BY 3 DESC, 1 ASC
        `.returnsRow({
          name: "pg/text@1",
          units: "pg/int4@1",
          revenue: "pg/float8@1",
        }).build(),
      ),
      db.query(
        db.raw.sql`
          SELECT
            COUNT(*) FILTER (WHERE i."quantity" > i."lowStockThreshold")::int4 AS in_stock,
            COUNT(*) FILTER (WHERE i."quantity" > 0 AND i."quantity" <= i."lowStockThreshold")::int4 AS low_stock,
            COUNT(*) FILTER (WHERE i."quantity" <= 0)::int4 AS out_of_stock,
            COALESCE(SUM(i."quantity"), 0)::int4 AS tracked_units,
            COALESCE(SUM(CASE WHEN i."quantity" <= i."lowStockThreshold" THEN i."quantity" * v."price" ELSE 0 END), 0)::float8 AS low_stock_value
          FROM "Inventory" i
          JOIN "ProductVariant" v ON v."id" = i."variantId"
          JOIN "Product" p ON p."id" = v."productId"
          WHERE p."deletedAt" IS NULL
        `.returnsRow({
          in_stock: "pg/int4@1",
          low_stock: "pg/int4@1",
          out_of_stock: "pg/int4@1",
          tracked_units: "pg/int4@1",
          low_stock_value: "pg/float8@1",
        }).build(),
      ),
    ]);

  const kpiRows = results[0] as Array<{ current_revenue: number; previous_revenue: number; current_orders: number; previous_orders: number }>;
  const unitRows = results[1] as Array<{ current_units: number; previous_units: number }>;
  const seriesRows = (results[2] as Array<{ bucket: string | Date; current: number; previous: number; current_orders: number; previous_orders: number }>).map((row) => ({
    ...row,
    bucket: row.bucket instanceof Date ? row.bucket : new Date(row.bucket),
  }));
  const productRows = results[3] as Array<{ product_key: string; product_name: string; units: number; revenue: number }>;
  const statusRows = results[4] as Array<{ status: string; count: number }>;
  const categoryRows = results[5] as Array<{ name: string; units: number; revenue: number }>;
  const inventoryRows = ((results as unknown[])[6] ?? []) as Array<{ in_stock: number; low_stock: number; out_of_stock: number; tracked_units: number; low_stock_value: number }>;
  const kpi = kpiRows[0] ?? { current_revenue: 0, previous_revenue: 0, current_orders: 0, previous_orders: 0 };
  const units = unitRows[0] ?? { current_units: 0, previous_units: 0 };
  const inv = inventoryRows[0] ?? { in_stock: 0, low_stock: 0, out_of_stock: 0, tracked_units: 0, low_stock_value: 0 };

  const currentRevenue = roundCurrency(kpi.current_revenue);
  const previousRevenue = roundCurrency(kpi.previous_revenue);
  const currentOrders = kpi.current_orders;
  const previousOrders = kpi.previous_orders;
  const currentUnits = units.current_units;
  const previousUnits = units.previous_units;

  const currentAov = currentOrders > 0 ? currentRevenue / currentOrders : 0;
  const previousAov = previousOrders > 0 ? previousRevenue / previousOrders : 0;

  const statusTotal = statusRows.reduce((sum, row) => sum + row.count, 0);
  const orderStatuses: OrderStatusRow[] = statusRows
    .map((row) => ({
      status: row.status,
      label: ORDER_STATUS_LABELS[row.status] ?? row.status.replaceAll("_", " "),
      count: row.count,
      share: statusTotal > 0 ? roundOne((row.count / statusTotal) * 100) : 0,
    }))
    .sort((a, b) => {
      const aIndex = ORDER_STATUSES.indexOf(a.status as (typeof ORDER_STATUSES)[number]);
      const bIndex = ORDER_STATUSES.indexOf(b.status as (typeof ORDER_STATUSES)[number]);
      return (aIndex === -1 ? 99 : aIndex) - (bIndex === -1 ? 99 : bIndex);
    });

  const categoryTotal = categoryRows.reduce((sum, row) => sum + row.revenue, 0);
  const categories: CategoryRevenueRow[] = categoryRows.map((row) => ({
    name: row.name,
    units: row.units,
    revenue: roundCurrency(row.revenue),
    share: categoryTotal > 0 ? roundOne((row.revenue / categoryTotal) * 100) : 0,
  }));

  const products: ProductPerformanceRow[] = productRows.map((row) => ({
    key: row.product_key,
    name: row.product_name,
    units: row.units,
    revenue: roundCurrency(row.revenue),
  }));

  const salesSeries = buildSeries(
    seriesRows,
    range.from,
    range.to,
    range.previousFrom,
    range.previousTo,
    range.bucket,
  );

  const salesTotalCurrent = salesSeries.reduce((sum, point) => sum + point.current, 0);
  const salesTotalPrevious = salesSeries.reduce((sum, point) => sum + point.previous, 0);

  return {
    generatedAt: now.toISOString(),
    range: serializeAnalyticsRange(range),
    kpis: {
      revenue: makeMetric(currentRevenue, previousRevenue),
      orders: makeMetric(currentOrders, previousOrders),
      productsSold: makeMetric(currentUnits, previousUnits),
      averageOrderValue: makeMetric(roundCurrency(currentAov), roundCurrency(previousAov)),
    },
    salesSeries,
    salesTotalCurrent,
    salesTotalPrevious,
    products,
    productSort: filters.productSort,
    productDirection: filters.productDirection,
    orderStatuses,
    orderTotal: statusTotal,
    categories,
    categoryTotal: roundCurrency(categoryTotal),
    inventory: {
      inStock: inv.in_stock,
      lowStock: inv.low_stock,
      outOfStock: inv.out_of_stock,
      trackedUnits: inv.tracked_units,
      lowStockValue: roundCurrency(inv.low_stock_value),
    },
  };
}
