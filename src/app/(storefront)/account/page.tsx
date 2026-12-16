import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bell, Heart, MapPin, Package, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Badge, EmptyState, Stat } from "@/components/ui/card";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { formatMoney, formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "My account",
  robots: { index: false, follow: true },
};

const ACTIVE_STATUSES = [
  "PENDING_PAYMENT",
  "PAYMENT_PROCESSING",
  "PAID",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
] as const;

function statusTone(status: string) {
  if (status === "DELIVERED") return "success" as const;
  if (status === "CANCELLED" || status === "FAILED") return "error" as const;
  if (status === "REFUNDED" || status === "REFUND_REQUESTED") return "clay" as const;
  if (status === "PENDING_PAYMENT" || status === "PAYMENT_PROCESSING") return "warning" as const;
  return "forest" as const;
}

export default async function AccountOverviewPage() {
  const user = await requireUser("/account");

  const [orders, orderCount, activeCount, wishlistCount, unreadCount, address, openTickets] =
    await Promise.all([
      db.orm.public.Order.where({ userId: user.id })
        .orderBy((o) => o.createdAt.desc())
        .include("items", (i) => i.limit(1))
        .include("shippingMethod")
        .limit(4)
        .all(),
      db.orm.public.Order.where({ userId: user.id })
        .aggregate((a) => ({ count: a.count() }))
        .then((result) => result.count),
      db.orm.public.Order.where({ userId: user.id })
        .where((o) => o.status.in([...ACTIVE_STATUSES]))
        .aggregate((a) => ({ count: a.count() }))
        .then((result) => result.count),
      db.orm.public.WishlistItem.where((wi) => wi.wishlist.some({ userId: user.id }))
        .aggregate((a) => ({ count: a.count() }))
        .then((result) => result.count),
      db.orm.public.Notification.where({ userId: user.id, channel: "IN_APP" })
        .where((n) => n.status.neq("READ"))
        .aggregate((a) => ({ count: a.count() }))
        .then((result) => result.count),
      db.orm.public.Address.where({ userId: user.id, deletedAt: null })
        .orderBy((a) => a.createdAt.desc())
        .all()
        .then(
          (rows) =>
            rows.sort((a, b) => Number(b.isDefault) - Number(a.isDefault))[0] ?? null,
        ),
      db.orm.public.SupportConversation.where({ userId: user.id })
        .where((c) => c.status.in(["OPEN", "PENDING"]))
        .aggregate((a) => ({ count: a.count() }))
        .then((result) => result.count),
    ]);

  return (
    <div className="space-y-8">
      <div className="rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft sm:p-8">
        <p className="eyebrow">Your account</p>
        <h1 className="mt-3 font-display text-display-sm text-forest">
          Welcome back, {user.name.split(" ")[0]}.
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-7 text-muted-foreground">
          Track orders, keep delivery details current and pick up where you left off. Everything here is
          tied to your account, not a guest session.
        </p>
        {!user.emailVerifiedAt ? (
          <p className="mt-3 rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-[13px] text-warning">
            Your email is not verified yet. Verify it to check out and receive receipts.
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Orders placed" value={orderCount} />
        <Stat label="In progress" value={activeCount} tone="clay" hint="Being prepared or delivered" />
        <Stat label="Wishlist" value={wishlistCount} tone="gold" />
        <Stat label="Unread notices" value={unreadCount} hint={openTickets > 0 ? `${openTickets} open support thread${openTickets === 1 ? "" : "s"}` : undefined} />
      </div>

      <section>
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Recent activity</p>
            <h2 className="mt-2 font-display text-[34px] leading-tight text-forest">Your latest orders</h2>
          </div>
          <Link
            href="/account/orders"
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            All orders <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-4">
          {orders.length === 0 ? (
            <EmptyState
              title="No orders yet"
              description="When you place your first order it will appear here with live status and tracking."
              icon={<Package className="h-8 w-8" />}
              action={
                <Link
                  href="/shop"
                  className="rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-white"
                >
                  Start shopping
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-[1.25rem] border border-border bg-surface shadow-soft">
              {orders.map((order) => (
                <li key={order.id}>
                  <Link
                    href={`/account/orders/${order.id}`}
                    className="flex flex-wrap items-center gap-4 px-5 py-4 transition-colors hover:bg-background"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[12px] font-semibold text-forest">{order.orderNumber}</p>
                      <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
                        {order.items[0]?.productName ?? "Order"}
                        {order.items.length > 1 ? ` +${order.items.length - 1} more` : ""} ·{" "}
                        {formatDate(order.createdAt)}
                      </p>
                    </div>
                    <Badge tone={statusTone(order.status)}>
                      {ORDER_STATUS_LABELS[order.status] ?? order.status}
                    </Badge>
                    <span className="w-24 text-right text-sm font-semibold text-forest">
                      {formatMoney(Number(order.grandTotal))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-[1.25rem] border border-border bg-surface p-6 shadow-soft">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-primary" />
            <h2 className="font-display text-[28px] text-forest">Default delivery address</h2>
          </div>
          {address ? (
            <div className="mt-3 text-sm leading-6 text-muted-foreground">
              <p className="font-medium text-forest">{address.fullName}</p>
              <p>{address.line1}</p>
              {address.line2 ? <p>{address.line2}</p> : null}
              <p>
                {address.city}, {address.region}
              </p>
              <p>{address.phone}</p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              No saved address yet. You can save one during checkout or add it now.
            </p>
          )}
          <Link
            href="/account/addresses"
            className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline"
          >
            Manage addresses <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>

        <section className="rounded-[1.25rem] border border-border bg-surface p-6 shadow-soft">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent" />
            <h2 className="font-display text-lg text-forest">Quick links</h2>
          </div>
          <ul className="mt-3 space-y-2 text-[13px]">
            <li>
              <Link href="/account/wishlist" className="flex items-center gap-2 text-forest hover:text-primary">
                <Heart className="h-4 w-4 text-muted-foreground" /> Saved spices ({wishlistCount})
              </Link>
            </li>
            <li>
              <Link href="/account/notifications" className="flex items-center gap-2 text-forest hover:text-primary">
                <Bell className="h-4 w-4 text-muted-foreground" /> Notifications ({unreadCount} unread)
              </Link>
            </li>
            <li>
              <Link href="/account/support" className="flex items-center gap-2 text-forest hover:text-primary">
                <Package className="h-4 w-4 text-muted-foreground" /> Ask about an order
              </Link>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
