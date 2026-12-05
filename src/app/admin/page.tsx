import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { Badge, Stat } from "@/components/ui/card";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { formatMoney, formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Admin dashboard",
  robots: { index: false, follow: false },
};

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; denied?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.DASHBOARD_VIEW);
  const query = await searchParams;

  const now = new Date();
  const today = startOfDay(now);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    paidAggregate,
    paidMonthAggregate,
    ordersToday,
    pendingFulfilment,
    customerCount,
    lowStockRows,
    recentOrders,
    topProducts,
    refundsRequested,
    openSupport,
    recentPaidOrders,
    orderCount,
  ] = await Promise.all([
    db.order.aggregate({
      where: { paymentStatus: "SUCCEEDED" },
      _sum: { grandTotal: true },
      _count: { _all: true },
    }),
    db.order.aggregate({
      where: { paymentStatus: "SUCCEEDED", paidAt: { gte: monthAgo } },
      _sum: { grandTotal: true },
      _count: { _all: true },
    }),
    db.order.count({ where: { createdAt: { gte: today } } }),
    db.order.count({
      where: { status: { in: ["PAID", "CONFIRMED", "PROCESSING", "PACKED"] } },
    }),
    db.user.count({ where: { role: { name: "CUSTOMER" }, deletedAt: null } }),
    db.inventory.findMany({
      where: { quantity: { lte: db.inventory.fields.lowStockThreshold } },
      include: { variant: { include: { product: { select: { name: true, slug: true } } } } },
      orderBy: { quantity: "asc" },
      take: 6,
    }),
    db.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { items: { take: 1 }, user: { select: { name: true } } },
    }),
    db.product.findMany({
      where: { deletedAt: null },
      orderBy: { soldCount: "desc" },
      take: 5,
      select: { id: true, name: true, slug: true, soldCount: true, basePrice: true },
    }),
    db.refund.count({ where: { status: "REQUESTED" } }),
    db.supportConversation.count({ where: { status: { in: ["OPEN", "PENDING"] } } }),
    db.order.findMany({
      where: { paymentStatus: "SUCCEEDED", paidAt: { gte: weekAgo } },
      select: { paidAt: true, grandTotal: true },
    }),
    db.order.count(),
  ]);

  const revenue = Number(paidAggregate._sum.grandTotal ?? 0);
  const paidOrders = paidAggregate._count._all;
  const aov = paidOrders > 0 ? revenue / paidOrders : 0;
  const monthRevenue = Number(paidMonthAggregate._sum.grandTotal ?? 0);
  const monthOrders = paidMonthAggregate._count._all;

  const days = Array.from({ length: 7 }).map((_, index) => {
    const day = startOfDay(new Date(now.getTime() - (6 - index) * 24 * 60 * 60 * 1000));
    const next = new Date(day.getTime() + 24 * 60 * 60 * 1000);
    const total = recentPaidOrders
      .filter((order) => order.paidAt && order.paidAt >= day && order.paidAt < next)
      .reduce((sum, order) => sum + Number(order.grandTotal), 0);
    return { day, total };
  });
  const peak = Math.max(1, ...days.map((entry) => entry.total));

  return (
    <div>
      <AdminPageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Live figures from paid orders, stock records and open conversations. Nothing here is simulated."
        actions={
          <Link
            href="/admin/reports"
            className="rounded-full border border-forest/20 bg-surface px-4 py-2 text-[12px] font-semibold text-forest hover:bg-forest/5"
          >
            Open reports
          </Link>
        }
      />
      <AdminNotice saved={query.saved} error={query.denied ? "You do not have permission to view that section." : query.error} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Paid revenue" value={formatMoney(revenue)} hint={`${paidOrders} paid order${paidOrders === 1 ? "" : "s"} all time`} />
        <Stat
          label="Last 30 days"
          value={formatMoney(monthRevenue)}
          hint={`${monthOrders} paid order${monthOrders === 1 ? "" : "s"}`}
          tone="clay"
        />
        <Stat label="Average order" value={formatMoney(aov)} hint="Across paid orders" tone="gold" />
        <Stat label="Orders today" value={ordersToday} hint={`${orderCount} orders all time`} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Awaiting fulfilment" value={pendingFulfilment} hint="Paid to packed" />
        <Stat label="Customers" value={customerCount} hint="Registered customer accounts" />
        <Stat label="Refunds requested" value={refundsRequested} hint="Needs a decision" tone="clay" />
        <Stat label="Open support" value={openSupport} hint="Open or pending threads" tone="gold" />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <section className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-stone">Last 7 days</p>
              <h2 className="mt-1 font-display text-xl text-forest">Paid revenue by day</h2>
            </div>
            <p className="text-[11px] text-stone">Peak {formatMoney(peak)}</p>
          </div>
          <div className="mt-5 flex h-40 items-end gap-2 sm:gap-3">
            {days.map((entry) => (
              <div key={entry.day.toISOString()} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-md bg-forest/80 transition-all"
                    style={{ height: `${Math.max(2, (entry.total / peak) * 100)}%` }}
                    title={`${formatDate(entry.day)}: ${formatMoney(entry.total)}`}
                  />
                </div>
                <p className="text-[10px] text-stone">
                  {entry.day.toLocaleDateString("en-GH", { weekday: "short" })}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-stone">Stock watch</p>
              <h2 className="mt-1 font-display text-xl text-forest">Low stock</h2>
            </div>
            <Link href="/admin/inventory" className="text-[11px] font-semibold text-clay hover:underline">
              Inventory
            </Link>
          </div>
          {lowStockRows.length === 0 ? (
            <p className="mt-5 rounded-xl border border-dashed border-line px-4 py-6 text-center text-[13px] text-stone">
              Nothing is below its low-stock threshold.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {lowStockRows.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-ink">{row.variant.product.name}</p>
                    <p className="text-[11px] text-stone">{row.variant.name} · {row.variant.sku}</p>
                  </div>
                  <Badge tone={row.quantity <= 0 ? "error" : "warning"}>
                    {row.quantity} left
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <section className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <h2 className="font-display text-lg text-forest">Recent orders</h2>
            <Link href="/admin/orders" className="text-[11px] font-semibold text-clay hover:underline">
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-cream/60 text-[10px] uppercase tracking-[0.12em] text-stone">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Order</th>
                  <th className="px-3 py-2.5 font-semibold">Customer</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-stone">
                      No orders yet.
                    </td>
                  </tr>
                ) : (
                  recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-cream/40">
                      <td className="px-5 py-3">
                        <Link href={`/admin/orders/${order.id}`} className="font-mono text-[11px] font-semibold text-forest hover:underline">
                          {order.orderNumber}
                        </Link>
                        <p className="text-[10px] text-stone">{formatDate(order.createdAt)}</p>
                      </td>
                      <td className="px-3 py-3 text-ink">
                        <p className="truncate">{order.user.name}</p>
                        <p className="truncate text-[10px] text-stone">{order.customerEmail}</p>
                      </td>
                      <td className="px-3 py-3">
                        <Badge
                          tone={
                            order.status === "DELIVERED"
                              ? "success"
                              : order.status === "CANCELLED" || order.status === "FAILED"
                                ? "error"
                                : order.status === "PENDING_PAYMENT"
                                  ? "warning"
                                  : "forest"
                          }
                        >
                          {ORDER_STATUS_LABELS[order.status] ?? order.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-forest">
                        {formatMoney(Number(order.grandTotal))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="font-display text-lg text-forest">Top sellers</h2>
          <p className="mt-0.5 text-[11px] text-stone">By units sold across all orders.</p>
          <ul className="mt-4 space-y-3">
            {topProducts.map((product, index) => (
              <li key={product.id} className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest/8 text-[11px] font-bold text-forest">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={`/product/${product.slug}`} className="block truncate text-[13px] font-medium text-ink hover:text-clay">
                    {product.name}
                  </Link>
                  <p className="text-[11px] text-stone">{product.soldCount} sold</p>
                </div>
                <span className="text-[12px] font-semibold text-forest">{formatMoney(Number(product.basePrice))}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
