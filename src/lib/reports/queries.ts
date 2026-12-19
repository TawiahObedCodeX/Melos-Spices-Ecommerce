import "server-only";
import { db } from "@/lib/db";
import type { ReportExtras } from "./types";

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Report-only aggregates. Chart data and period KPIs come from
 * `getAnalytics()` so revenue eligibility stays identical across admin pages.
 */
export async function getReportExtras(from: Date, to: Date): Promise<ReportExtras> {
  const fromIso = from.toISOString();
  const toIso = to.toISOString();

  const [lifetimeRow, customerRow, refundRow, dailyOrderRows] = await Promise.all([
    db.query(
      db.raw.sql`
        SELECT
          COALESCE(SUM("grandTotal"), 0)::float8 AS revenue,
          COUNT(*)::int4 AS orders,
          COALESCE(SUM("discountTotal"), 0)::float8 AS discounts,
          COALESCE(SUM("shippingTotal"), 0)::float8 AS shipping
        FROM "Order"
        WHERE "paymentStatus" = 'SUCCEEDED'
          AND "status" NOT IN ('CANCELLED', 'REFUNDED', 'FAILED')
      `.returnsRow({
        revenue: "pg/float8@1",
        orders: "pg/int4@1",
        discounts: "pg/float8@1",
        shipping: "pg/float8@1",
      }).build(),
    ),
    db.query(
      db.raw.sql`
        SELECT
          (
            SELECT COUNT(*)::int4
            FROM "User" u
            JOIN "Role" r ON r."id" = u."roleId"
            WHERE u."createdAt" >= ${fromIso}::timestamptz
              AND u."createdAt" < ${toIso}::timestamptz
              AND u."deletedAt" IS NULL
              AND r."name" = 'CUSTOMER'
          ) AS new_customers,
          (
            SELECT COUNT(DISTINCT o."userId")::int4
            FROM "Order" o
            WHERE o."paymentStatus" = 'SUCCEEDED'
              AND o."status" NOT IN ('CANCELLED', 'REFUNDED', 'FAILED')
              AND o."paidAt" >= ${fromIso}::timestamptz
              AND o."paidAt" < ${toIso}::timestamptz
              AND o."userId" IS NOT NULL
          ) AS buying_customers,
          (
            SELECT COUNT(*)::int4
            FROM (
              SELECT o."userId"
              FROM "Order" o
              WHERE o."paymentStatus" = 'SUCCEEDED'
                AND o."status" NOT IN ('CANCELLED', 'REFUNDED', 'FAILED')
                AND o."paidAt" >= ${fromIso}::timestamptz
                AND o."paidAt" < ${toIso}::timestamptz
                AND o."userId" IS NOT NULL
              GROUP BY o."userId"
              HAVING COUNT(*) > 1
            ) repeat_buyers
          ) AS repeat_buyers
      `.returnsRow({
        new_customers: "pg/int4@1",
        buying_customers: "pg/int4@1",
        repeat_buyers: "pg/int4@1",
      }).build(),
    ),
    db.query(
      db.raw.sql`
        SELECT
          COALESCE(SUM("amount"), 0)::float8 AS amount,
          COUNT(*)::int4 AS count
        FROM "Refund"
        WHERE "status" = 'COMPLETED'
          AND "createdAt" >= ${fromIso}::timestamptz
          AND "createdAt" < ${toIso}::timestamptz
      `.returnsRow({
        amount: "pg/float8@1",
        count: "pg/int4@1",
      }).build(),
    ),
    db.query(
      db.raw.sql`
        SELECT
          to_char(
            date_trunc('day', "paidAt" AT TIME ZONE 'UTC'),
            'YYYY-MM-DD"T"HH24:MI:SS"Z"'
          ) AS bucket,
          COUNT(*)::int4 AS orders
        FROM "Order"
        WHERE "paymentStatus" = 'SUCCEEDED'
          AND "status" NOT IN ('CANCELLED', 'REFUNDED', 'FAILED')
          AND "paidAt" >= ${fromIso}::timestamptz
          AND "paidAt" < ${toIso}::timestamptz
        GROUP BY 1
        ORDER BY 1
      `.returnsRow({
        bucket: "pg/text@1",
        orders: "pg/int4@1",
      }).build(),
    ),
  ]);

  const lifetime = lifetimeRow[0] ?? {
    revenue: 0,
    orders: 0,
    discounts: 0,
    shipping: 0,
  };
  const customers = customerRow[0] ?? {
    new_customers: 0,
    buying_customers: 0,
    repeat_buyers: 0,
  };
  const refunds = refundRow[0] ?? { amount: 0, count: 0 };

  const dailyOrders: Record<string, number> = {};
  for (const row of dailyOrderRows) {
    dailyOrders[new Date(String(row.bucket)).toISOString()] = row.orders;
  }

  return {
    dailyOrders,
    newCustomers: customers.new_customers,
    repeatBuyers: customers.repeat_buyers,
    buyingCustomers: customers.buying_customers,
    refundedAmount: roundCurrency(refunds.amount),
    refundCount: refunds.count,
    allTimeRevenue: roundCurrency(lifetime.revenue),
    allTimeOrders: lifetime.orders,
    discounts: roundCurrency(lifetime.discounts),
    shipping: roundCurrency(lifetime.shipping),
  };
}
