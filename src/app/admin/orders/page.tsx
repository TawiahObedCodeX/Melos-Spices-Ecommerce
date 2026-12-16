import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { or } from "@prisma/orm-postgres/orm-client";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { Badge } from "@/components/ui/card";
import { Pagination } from "@/components/storefront/pagination";
import { ORDER_STATUS_LABELS, ORDER_STATUSES, PAYMENT_STATUS_LABELS } from "@/lib/constants";
import { formatMoney, formatDateTime } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Orders",
  robots: { index: false, follow: false },
};

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string; saved?: string; error?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.ORDERS_VIEW);
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const pageSize = 20;

  const status = query.status && ORDER_STATUSES.includes(query.status as never) ? query.status : undefined;
  const q = (query.q ?? "").trim();

  const pattern = `%${q}%`;
  let collection = db.orm.public.Order.where({});
  if (status) {
    collection = collection.where({ status: status as never });
  }
  if (q) {
    collection = collection.where((o) =>
      or(o.orderNumber.ilike(pattern), o.customerEmail.ilike(pattern), o.customerName.ilike(pattern)),
    );
  }

  const [orders, totalAggregate] = await Promise.all([
    collection
      .orderBy((o) => o.createdAt.desc())
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .include("items", (i) => i.limit(1))
      .include("user", (u) => u.select("name", "email"))
      .all(),
    collection.aggregate((a) => ({ count: a.count() })),
  ]);

  const total = totalAggregate.count;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <AdminPageHeader
        eyebrow="Commerce"
        title="Orders"
        description="Every order with payment and fulfilment status. Open an order to update status, log a refund or record shipment details."
      />
      <AdminNotice saved={query.saved} error={query.error} />

      <form className="mb-4 flex flex-wrap gap-2" action="/admin/orders">
        <input
          name="q"
          defaultValue={q}
          placeholder="Order number, name or email"
          className="h-10 min-w-[220px] flex-1 rounded-xl border border-border bg-surface px-3.5 text-sm focus:border-primary focus:outline-none"
        />
        <select
          name="status"
          defaultValue={status ?? ""}
          className="h-10 rounded-xl border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
        >
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((entry) => (
            <option key={entry} value={entry}>
              {ORDER_STATUS_LABELS[entry] ?? entry}
            </option>
          ))}
        </select>
        <button type="submit" className="h-10 rounded-xl bg-forest px-4 text-sm font-semibold text-white">
          Filter
        </button>
        {q || status ? (
          <Link href="/admin/orders" className="inline-flex h-10 items-center rounded-xl border border-border px-4 text-sm text-muted-foreground">
            Clear
          </Link>
        ) : null}
      </form>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-[13px]">
            <thead className="bg-background text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-3 py-3 font-semibold">Customer</th>
                <th className="px-3 py-3 font-semibold">Placed</th>
                <th className="px-3 py-3 font-semibold">Payment</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-3 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3 text-right font-semibold" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                    No orders match this filter.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-background/80">
                    <td className="px-4 py-3">
                      <p className="font-mono text-[12px] font-semibold text-forest">{order.orderNumber}</p>
                      <p className="text-[12px] text-muted-foreground">{order.items[0]?.productName ?? "—"}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-forest">{order.customerName}</p>
                      <p className="text-[12px] text-muted-foreground">{order.customerEmail}</p>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{formatDateTime(order.createdAt)}</td>
                    <td className="px-3 py-3">
                      <Badge
                        tone={
                          order.paymentStatus === "SUCCEEDED"
                            ? "success"
                            : order.paymentStatus === "FAILED"
                              ? "error"
                              : order.paymentStatus === "REFUNDED" || order.paymentStatus === "PARTIALLY_REFUNDED"
                                ? "clay"
                                : "warning"
                        }
                      >
                        {PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus}
                      </Badge>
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
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="rounded-full border border-border px-3 py-1.5 text-[12px] font-semibold text-forest hover:bg-primary/5"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4">
        <Pagination page={page} pageCount={pageCount} basePath="/admin/orders" params={{ q: q || undefined, status }} />
      </div>
    </div>
  );
}
