import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { formatMoney, formatDate } from "@/lib/utils";
import { Badge, EmptyState } from "@/components/ui/card";
import { Pagination } from "@/components/storefront/pagination";

export const metadata: Metadata = {
  title: "Your orders",
  robots: { index: false, follow: true },
};

const FILTERS = [
  { value: "all", label: "All" },
  { value: "active", label: "In progress" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
] as const;

const ACTIVE_STATUSES = [
  "PENDING_PAYMENT",
  "PAYMENT_PROCESSING",
  "PAID",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
];

function statusTone(status: string) {
  if (status === "DELIVERED") return "success" as const;
  if (status === "CANCELLED" || status === "FAILED") return "error" as const;
  if (status === "REFUNDED" || status === "REFUND_REQUESTED") return "clay" as const;
  if (status === "PENDING_PAYMENT" || status === "PAYMENT_PROCESSING") return "warning" as const;
  return "forest" as const;
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const user = await requireUser("/account/orders");
  const query = await searchParams;
  const filter = FILTERS.some((entry) => entry.value === query.status) ? query.status! : "all";
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const pageSize = 10;

  let ordersQuery = db.orm.public.Order.where({ userId: user.id });
  if (filter === "active") {
    ordersQuery = ordersQuery.where((o) => o.status.in(ACTIVE_STATUSES as never[]));
  } else if (filter === "delivered") {
    ordersQuery = ordersQuery.where({ status: "DELIVERED" });
  } else if (filter === "cancelled") {
    ordersQuery = ordersQuery.where((o) => o.status.in(["CANCELLED", "FAILED", "REFUNDED"] as never[]));
  }

  const [orders, total] = await Promise.all([
    ordersQuery
      .orderBy((o) => o.createdAt.desc())
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .include("items")
      .include("shipment")
      .all(),
    ordersQuery.aggregate((a) => ({ count: a.count() })).then((result) => result.count),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Order history</p>
          <h1 className="mt-2 font-display text-[30px] leading-tight text-forest sm:text-[36px]">
            Your orders
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {total} order{total === 1 ? "" : "s"} on this account.
          </p>
        </div>
        <Link href="/shop" className="text-sm font-semibold text-primary hover:underline">
          Shop again
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {FILTERS.map((entry) => (
          <Link
            key={entry.value}
            href={entry.value === "all" ? "/account/orders" : `/account/orders?status=${entry.value}`}
            className={
              filter === entry.value
                ? "rounded-full bg-forest px-4 py-1.5 text-[13px] font-semibold text-white"
                : "rounded-full border border-border bg-surface px-4 py-1.5 text-[13px] font-medium text-muted-foreground hover:border-forest/30 hover:text-forest"
            }
          >
            {entry.label}
          </Link>
        ))}
      </div>

      <div className="mt-5">
        {orders.length === 0 ? (
          <EmptyState
            title="No orders in this view"
            description="Try another filter or start a new order from the shop."
            action={
              <Link href="/shop" className="rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-white">
                Shop the collection
              </Link>
            }
          />
        ) : (
          <ul className="space-y-3">
            {orders.map((order) => {
              const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
              return (
                <li key={order.id} className="overflow-hidden rounded-2xl border border-border bg-surface">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/80 px-5 py-3">
                    <div>
                      <p className="font-mono text-[12px] font-semibold text-forest">{order.orderNumber}</p>
                      <p className="text-[11px] text-muted-foreground">Placed {formatDate(order.createdAt)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge tone={statusTone(order.status)}>
                        {ORDER_STATUS_LABELS[order.status] ?? order.status}
                      </Badge>
                      <span className="text-sm font-semibold text-forest">
                        {formatMoney(Number(order.grandTotal))}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 px-5 py-4">
                    <div className="flex -space-x-2">
                      {order.items.slice(0, 4).map((item) => (
                        <span
                          key={item.id}
                          className="relative h-12 w-12 overflow-hidden rounded-lg border border-border bg-sand"
                        >
                          {item.imageUrl ? (
                            <Image src={item.imageUrl} alt={item.productName} fill sizes="48px" className="object-cover" />
                          ) : null}
                        </span>
                      ))}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-forest">
                        {order.items[0]?.productName ?? "Order"}
                        {order.items.length > 1 ? ` +${order.items.length - 1} more item${order.items.length > 2 ? "s" : ""}` : ""}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {itemCount} unit{itemCount === 1 ? "" : "s"}
                        {order.shipment?.trackingNumber ? ` · Tracking ${order.shipment.trackingNumber}` : ""}
                      </p>
                    </div>
                    <Link
                      href={`/account/orders/${order.id}`}
                      className="inline-flex h-9 items-center rounded-full border border-border px-4 text-[13px] font-semibold text-forest hover:bg-primary/5"
                    >
                      View details
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Pagination page={page} pageCount={pageCount} basePath="/account/orders" params={{ status: filter === "all" ? undefined : filter }} />
    </div>
  );
}
