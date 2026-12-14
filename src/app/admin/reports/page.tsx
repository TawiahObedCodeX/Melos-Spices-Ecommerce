import type { Metadata } from "next";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader } from "@/components/admin/admin-page";
import { Stat } from "@/components/ui/card";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { formatMoney, formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Reports",
  robots: { index: false, follow: false },
};

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.REPORTS_VIEW);
  const query = await searchParams;
  const days = [7, 30, 90].includes(Number(query.days)) ? Number(query.days) : 30;

  const now = new Date();
  const from = startOfDay(new Date(now.getTime() - (days - 1) * 24 * 60 * 60 * 1000));

  const [paid, paidInRange, ordersByStatus, topProductsRaw, newCustomersAggregate, repeatCustomers, topCategoriesRaw, refundTotals] =
    await Promise.all([
      db.orm.public.Order.where({ paymentStatus: "SUCCEEDED" }).aggregate((a) => ({
        sumGrand: a.sum("grandTotal"),
        sumDiscount: a.sum("discountTotal"),
        sumShipping: a.sum("shippingTotal"),
        count: a.count(),
      })),
      db.orm.public.Order.where({ paymentStatus: "SUCCEEDED" })
        .where((o) => o.paidAt.gte(from))
        .select("grandTotal", "paidAt", "userId", "shippingTotal")
        .all(),
      db.orm.public.Order.groupBy("status").aggregate((a) => ({ count: a.count() })),
      db.orm.public.OrderItem.where((oi) => oi.order.some((o) => o.paymentStatus.eq("SUCCEEDED")))
        .where((oi) => oi.order.some((o) => o.paidAt.gte(from)))
        .groupBy("productName")
        .aggregate((a) => ({ quantity: a.sum("quantity"), lineTotal: a.sum("lineTotal") })),
      db.orm.public.User.where((u) => u.createdAt.gte(from))
        .where((u) => u.role.some((r) => r.name.eq("CUSTOMER")))
        .aggregate((a) => ({ count: a.count() })),
      db.orm.public.Order.where({ paymentStatus: "SUCCEEDED" })
        .where((o) => o.paidAt.gte(from))
        .groupBy("userId")
        .having((h) => h.count().gt(1))
        .aggregate((a) => ({ count: a.count() })),
      db.orm.public.OrderItem.where((oi) => oi.order.some((o) => o.paymentStatus.eq("SUCCEEDED")))
        .where((oi) => oi.order.some((o) => o.paidAt.gte(from)))
        .where((oi) => oi.productId.isNotNull())
        .groupBy("productId")
        .aggregate((a) => ({ lineTotal: a.sum("lineTotal") })),
      db.orm.public.Refund.where({ status: "COMPLETED" })
        .where((r) => r.createdAt.gte(from))
        .aggregate((a) => ({ sum: a.sum("amount"), count: a.count() })),
    ]);

  const topProducts = [...topProductsRaw]
    .sort((a, b) => Number(b.lineTotal ?? 0) - Number(a.lineTotal ?? 0))
    .slice(0, 8);
  const topCategories = [...topCategoriesRaw]
    .sort((a, b) => Number(b.lineTotal ?? 0) - Number(a.lineTotal ?? 0))
    .slice(0, 6);

  const rangeRevenue = paidInRange.reduce((sum, order) => sum + Number(order.grandTotal), 0);
  const rangeOrders = paidInRange.length;
  const rangeAov = rangeOrders > 0 ? rangeRevenue / rangeOrders : 0;
  const uniqueCustomers = new Set(paidInRange.map((order) => order.userId)).size;
  const repeatRate = uniqueCustomers > 0 ? Math.round((repeatCustomers.length / uniqueCustomers) * 100) : 0;
  const totalRevenue = Number(paid.sumGrand ?? 0);
  const allOrders = paid.count;
  const newCustomers = newCustomersAggregate.count;

  const statusTotal = ordersByStatus.reduce((sum, row) => sum + row.count, 0);

  return (
    <div>
      <AdminPageHeader
        eyebrow="Overview"
        title="Reports"
        description="Revenue, product and customer performance computed live from paid orders. Discounts and refunds are shown separately, never netted silently."
        actions={
          <div className="flex gap-1.5">
            {[7, 30, 90].map((option) => (
              <a
                key={option}
                href={`/admin/reports?days=${option}`}
                className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${days === option ? "bg-forest text-cream" : "border border-line bg-surface text-stone hover:text-forest"}`}
              >
                {option}d
              </a>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={`Revenue (${days}d)`} value={formatMoney(rangeRevenue)} hint={`${rangeOrders} paid orders`} />
        <Stat label={`Average order (${days}d)`} value={formatMoney(rangeAov)} hint="Paid orders only" tone="gold" />
        <Stat label={`New customers (${days}d)`} value={newCustomers} hint="Registered accounts" tone="clay" />
        <Stat label="Repeat buyers" value={`${repeatRate}%`} hint={`${repeatCustomers.length} returning in range`} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="All-time revenue" value={formatMoney(totalRevenue)} hint={`${allOrders} paid orders`} />
        <Stat label="Discounts given" value={formatMoney(Number(paid.sumDiscount ?? 0))} hint="All time, paid orders" />
        <Stat label="Refunded in range" value={formatMoney(Number(refundTotals.sum ?? 0))} hint={`${refundTotals.count} completed refunds`} />
        <Stat label="Shipping collected" value={formatMoney(Number(paid.sumShipping ?? 0))} hint="All time, paid orders" tone="gold" />
      </div>

      <p className="mt-3 text-[12px] text-stone">Range: {formatDate(from)} to {formatDate(now)}.</p>

      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        <section className="min-w-0 rounded-2xl border border-line bg-surface p-5">
          <h2 className="font-display text-lg text-forest">Top products by revenue</h2>
          <p className="mt-0.5 text-[12px] text-stone">Within the selected range, paid orders only.</p>
          <ol className="mt-4 space-y-3">
            {topProducts.length === 0 ? (
              <li className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-[13px] text-stone">No paid items in this range.</li>
            ) : (
              topProducts.map((product, index) => (
                <li key={product.productName} className="flex items-center gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest/8 text-[12px] font-bold text-forest">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{product.productName}</p>
                    <p className="text-[12px] text-stone">{product.quantity ?? 0} units</p>
                  </div>
                  <span className="text-[13px] font-semibold text-forest">{formatMoney(Number(product.lineTotal ?? 0))}</span>
                </li>
              ))
            )}
          </ol>
        </section>

        <section className="min-w-0 rounded-2xl border border-line bg-surface p-5">
          <h2 className="font-display text-lg text-forest">Orders by status</h2>
          <p className="mt-0.5 text-[12px] text-stone">All orders, regardless of payment.</p>
          <ul className="mt-4 space-y-2">
            {ordersByStatus
              .sort((a, b) => b.count - a.count)
              .map((row) => {
                const share = statusTotal > 0 ? Math.round((row.count / statusTotal) * 100) : 0;
                return (
                  <li key={row.status}>
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-ink">{ORDER_STATUS_LABELS[row.status] ?? row.status}</span>
                      <span className="text-stone">{row.count} · {share}%</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream">
                      <div className="h-full rounded-full bg-forest/70" style={{ width: `${Math.max(2, share)}%` }} />
                    </div>
                  </li>
                );
              })}
          </ul>
        </section>
      </div>

      <section className="mt-5 min-w-0 rounded-2xl border border-line bg-surface p-5">
        <h2 className="font-display text-lg text-forest">Revenue by category</h2>
        <p className="mt-0.5 text-[12px] text-stone">Paid order items in the selected range, grouped by product category.</p>
        <CategoryBreakdown from={from} rows={topCategories} />
      </section>
    </div>
  );
}

async function CategoryBreakdown({
  from,
  rows,
}: {
  from: Date;
  rows: Array<{ productId: string | null; lineTotal: unknown }>;
}) {
  const productIds = rows.map((row) => row.productId).filter((id): id is string => Boolean(id));
  if (productIds.length === 0) {
    return <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-[13px] text-stone">No paid items in this range.</p>;
  }
  const products = await db.orm.public.Product.where((p) => p.id.in(productIds))
    .include("category", (category) => category.select("name"))
    .all();
  const categoryByProduct = new Map(
    products.map((product) => [product.id, product.category?.name ?? "Uncategorised"]),
  );
  const totals = new Map<string, number>();
  for (const row of rows) {
    if (!row.productId) continue;
    const category = categoryByProduct.get(row.productId) ?? "Uncategorised";
    totals.set(category, (totals.get(category) ?? 0) + Number(row.lineTotal ?? 0));
  }
  const grand = Array.from(totals.values()).reduce((sum, value) => sum + value, 0) || 1;

  return (
    <div className="mt-4 space-y-2">
      {Array.from(totals.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([category, total]) => (
          <div key={category}>
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-ink">{category}</span>
              <span className="text-stone">{formatMoney(total)} · {Math.round((total / grand) * 100)}%</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream">
              <div className="h-full rounded-full bg-clay/70" style={{ width: `${Math.max(2, (total / grand) * 100)}%` }} />
            </div>
          </div>
        ))}
      <p className="pt-1 text-[12px] text-stone">Since {formatDate(from)}. Only the top products are included in this breakdown.</p>
    </div>
  );
}
