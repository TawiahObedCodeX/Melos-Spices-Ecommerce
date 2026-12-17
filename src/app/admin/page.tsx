import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeDollarSign,
  Boxes,
  Clock3,
  CreditCard,
  Package,
  ShoppingBag,
  Truck,
  Users,
  AlertTriangle,
  LifeBuoy,
  Star,
} from "lucide-react";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { AdminMetricCard, AdminPanel, StatusDot } from "@/components/admin/admin-ui";
import { Badge } from "@/components/ui/card";
import { ORDER_STATUS_LABELS, ROLE_LABELS } from "@/lib/constants";
import { formatMoney, formatDate, formatDateTime } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Admin dashboard",
  robots: { index: false, follow: false },
};

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function greeting(name: string) {
  const hour = new Date().getHours();
  const salutation = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const first = name.split(" ").filter(Boolean)[0] ?? "there";
  return `${salutation}, ${first}.`;
}

function statusTone(status: string): "success" | "warning" | "error" | "info" | "neutral" {
  if (status === "DELIVERED" || status === "PAID") return "success";
  if (status === "CANCELLED" || status === "FAILED" || status === "REFUNDED") return "error";
  if (status === "PENDING_PAYMENT" || status === "REFUND_REQUESTED") return "warning";
  if (
    status === "SHIPPED" ||
    status === "OUT_FOR_DELIVERY" ||
    status === "PROCESSING" ||
    status === "PACKED" ||
    status === "CONFIRMED"
  )
    return "info";
  return "neutral";
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; denied?: string }>;
}) {
  const user = await requireStaffPage(PERMISSIONS.DASHBOARD_VIEW);
  const query = await searchParams;

  const now = new Date();
  const today = startOfDay(now);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    paidAggregate,
    paidMonthAggregate,
    ordersTodayAggregate,
    pendingFulfilmentAggregate,
    customerCountAggregate,
    lowStockRows,
    recentOrders,
    topProducts,
    refundsRequestedAggregate,
    openSupportAggregate,
    recentPaidOrders,
    orderCountAggregate,
    pendingReviewsAggregate,
    recentSupport,
  ] = await Promise.all([
    db.orm.public.Order.where({ paymentStatus: "SUCCEEDED" }).aggregate((a) => ({
      sum: a.sum("grandTotal"),
      count: a.count(),
    })),
    db.orm.public.Order.where({ paymentStatus: "SUCCEEDED" })
      .where((o) => o.paidAt.gte(monthAgo))
      .aggregate((a) => ({ sum: a.sum("grandTotal"), count: a.count() })),
    db.orm.public.Order.where((o) => o.createdAt.gte(today)).aggregate((a) => ({ count: a.count() })),
    db.orm.public.Order.where((o) => o.status.in(["PAID", "CONFIRMED", "PROCESSING", "PACKED"])).aggregate((a) => ({
      count: a.count(),
    })),
    db.orm.public.User.where({ deletedAt: null })
      .where((u) => u.role.some((r) => r.name.eq("CUSTOMER")))
      .aggregate((a) => ({ count: a.count() })),
    db.orm.public.Inventory.where((i) => i.quantity.lte(i.lowStockThreshold))
      .include("variant", (v) => v.include("product", (p) => p.select("name", "slug")))
      .orderBy((i) => i.quantity.asc())
      .limit(6)
      .all(),
    db.orm.public.Order.orderBy((o) => o.createdAt.desc())
      .limit(7)
      .include("user", (u) => u.select("name"))
      .all(),
    db.orm.public.Product.where({ deletedAt: null })
      .orderBy((p) => p.soldCount.desc())
      .limit(5)
      .select("id", "name", "slug", "soldCount", "basePrice")
      .all(),
    db.orm.public.Refund.where({ status: "REQUESTED" }).aggregate((a) => ({ count: a.count() })),
    db.orm.public.SupportConversation.where((s) => s.status.in(["OPEN", "PENDING"])).aggregate((a) => ({
      count: a.count(),
    })),
    db.orm.public.Order.where({ paymentStatus: "SUCCEEDED" })
      .where((o) => o.paidAt.gte(weekAgo))
      .select("paidAt", "grandTotal")
      .all(),
    db.orm.public.Order.aggregate((a) => ({ count: a.count() })),
    db.orm.public.ProductReview.where({ status: "PENDING", deletedAt: null }).aggregate((a) => ({
      count: a.count(),
    })),
    db.orm.public.SupportConversation.where((s) => s.status.in(["OPEN", "PENDING"]))
      .orderBy((s) => s.lastMessageAt.desc())
      .limit(4)
      .include("user", (u) => u.select("name"))
      .all(),
  ]);

  const revenue = Number(paidAggregate.sum ?? 0);
  const paidOrders = paidAggregate.count;
  const aov = paidOrders > 0 ? revenue / paidOrders : 0;
  const monthRevenue = Number(paidMonthAggregate.sum ?? 0);
  const monthOrders = paidMonthAggregate.count;
  const ordersToday = ordersTodayAggregate.count;
  const pendingFulfilment = pendingFulfilmentAggregate.count;
  const customerCount = customerCountAggregate.count;
  const refundsRequested = refundsRequestedAggregate.count;
  const openSupport = openSupportAggregate.count;
  const orderCount = orderCountAggregate.count;
  const pendingReviews = pendingReviewsAggregate.count;

  const days = Array.from({ length: 7 }).map((_, index) => {
    const day = startOfDay(new Date(now.getTime() - (6 - index) * 24 * 60 * 60 * 1000));
    const next = new Date(day.getTime() + 24 * 60 * 60 * 1000);
    const total = recentPaidOrders
      .filter((order: { paidAt: Date | null; grandTotal: unknown }) => order.paidAt && order.paidAt >= day && order.paidAt < next)
      .reduce((sum: number, order: { grandTotal: unknown }) => sum + Number(order.grandTotal), 0);
    return { day, total };
  });
  const peak = Math.max(1, ...days.map((entry) => entry.total));

  const role = user.role;
  const roleLabel = ROLE_LABELS[role] ?? role;
  const isAdmin = role === "ADMIN" || role === "SUPER_ADMIN";
  const isInventory = role === "INVENTORY_MANAGER";
  const isOrders = role === "ORDER_MANAGER";
  const isSupport = role === "CUSTOMER_SUPPORT";

  const headline = isInventory
    ? "Track stock health, spot low inventory, and keep the catalogue ready to sell."
    : isOrders
      ? "Monitor incoming orders, fulfilment progress, and payments that need attention."
      : isSupport
        ? "Stay on top of customer conversations, reviews, and order issues that need a human response."
        : "Here’s a live view of sales, orders, stock, and service across Melo's Spices.";

  const quickActions = [
    isAdmin || isOrders ? { href: "/admin/orders", label: "View orders", icon: ShoppingBag } : null,
    isAdmin || isInventory ? { href: "/admin/products/new", label: "Add product", icon: Package } : null,
    isAdmin || isInventory ? { href: "/admin/inventory", label: "Manage inventory", icon: Boxes } : null,
    isAdmin || isSupport ? { href: "/admin/support", label: "Open support", icon: LifeBuoy } : null,
    isAdmin ? { href: "/admin/reports", label: "View reports", icon: BadgeDollarSign } : null,
  ].filter(Boolean) as Array<{ href: string; label: string; icon: typeof ShoppingBag }>;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow={roleLabel}
        title={greeting(user.name)}
        description={headline}
        actions={
          <div className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-[12px] text-muted-foreground">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {now.toLocaleDateString("en-GH", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
          </div>
        }
      />
      <AdminNotice
        saved={query.saved}
        error={query.denied ? "You don't have permission to view that section." : query.error}
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {(isAdmin || isOrders) && (
          <AdminMetricCard
            label="Paid revenue"
            value={formatMoney(revenue)}
            hint={`${paidOrders} paid order${paidOrders === 1 ? "" : "s"} all time`}
            icon={BadgeDollarSign}
            tone="primary"
          />
        )}
        {(isAdmin || isOrders) && (
          <AdminMetricCard
            label="Last 30 days"
            value={formatMoney(monthRevenue)}
            hint={`${monthOrders} paid order${monthOrders === 1 ? "" : "s"}`}
            icon={CreditCard}
          />
        )}
        {(isAdmin || isOrders) && (
          <AdminMetricCard
            label="Average order"
            value={formatMoney(aov)}
            hint="Across settled payments"
            icon={ShoppingBag}
            tone="gold"
          />
        )}
        {(isAdmin || isOrders) && (
          <AdminMetricCard
            label="Orders today"
            value={ordersToday}
            hint={`${orderCount} orders all time`}
            icon={Truck}
          />
        )}

        {isInventory && (
          <>
            <AdminMetricCard
              label="Low stock items"
              value={lowStockRows.filter((r) => r.quantity <= (r.lowStockThreshold ?? 0)).length}
              hint="At or below threshold (showing top items below)"
              icon={AlertTriangle}
              tone={lowStockRows.length > 0 ? "danger" : "success"}
            />
            <AdminMetricCard
              label="Awaiting fulfilment"
              value={pendingFulfilment}
              hint="Paid to packed"
              icon={Truck}
            />
            <AdminMetricCard
              label="Open support"
              value={openSupport}
              hint="May affect order issues"
              icon={LifeBuoy}
              tone="gold"
            />
            <AdminMetricCard label="Orders today" value={ordersToday} hint="New demand to plan for" icon={ShoppingBag} />
          </>
        )}

        {isSupport && (
          <>
            <AdminMetricCard
              label="Open conversations"
              value={openSupport}
              hint="Open or pending threads"
              icon={LifeBuoy}
              tone={openSupport > 0 ? "primary" : "success"}
            />
            <AdminMetricCard
              label="Pending reviews"
              value={pendingReviews}
              hint="Awaiting moderation"
              icon={Star}
              tone={pendingReviews > 0 ? "gold" : "default"}
            />
            <AdminMetricCard
              label="Refund requests"
              value={refundsRequested}
              hint="Needs a decision"
              icon={AlertTriangle}
              tone={refundsRequested > 0 ? "danger" : "default"}
            />
            <AdminMetricCard label="Orders today" value={ordersToday} hint="Potential support volume" icon={ShoppingBag} />
          </>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {isAdmin && (
          <AdminMetricCard label="Awaiting fulfilment" value={pendingFulfilment} hint="Paid, confirmed, processing, packed" icon={Truck} />
        )}
        {isAdmin && <AdminMetricCard label="Customers" value={customerCount} hint="Registered customer accounts" icon={Users} />}
        {(isAdmin || isOrders) && (
          <AdminMetricCard
            label="Refunds requested"
            value={refundsRequested}
            hint="Needs review"
            icon={AlertTriangle}
            tone={refundsRequested > 0 ? "danger" : "default"}
          />
        )}
        {(isAdmin || isOrders) && (
          <AdminMetricCard
            label="Open support"
            value={openSupport}
            hint="Open or pending conversations"
            icon={LifeBuoy}
            tone={openSupport > 0 ? "gold" : "default"}
          />
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        {(isAdmin || isOrders) && (
          <AdminPanel
            title="Revenue (last 7 days)"
            description="Settled payments grouped by day. Hover a bar for the exact total."
            action={<span className="text-[12px] text-muted-foreground">Peak {formatMoney(peak)}</span>}
          >
            <div className="flex h-52 items-end gap-2 sm:gap-3">
              {days.map((entry) => {
                const pct = (entry.total / peak) * 100;
                return (
                  <div key={entry.day.toISOString()} className="group flex flex-1 flex-col items-center gap-2">
                    <div className="relative flex w-full flex-1 items-end">
                      <div
                        className="w-full rounded-t-lg bg-gradient-to-t from-primary to-[#D06A57] transition-all duration-300 group-hover:opacity-90"
                        style={{ height: `${Math.max(entry.total > 0 ? 6 : 2, pct)}%` }}
                        title={`${formatDate(entry.day)}: ${formatMoney(entry.total)}`}
                        aria-label={`${formatDate(entry.day)} revenue ${formatMoney(entry.total)}`}
                      />
                    </div>
                    <div className="text-center">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        {entry.day.toLocaleDateString("en-GH", { weekday: "short" })}
                      </p>
                      <p className="mt-0.5 hidden text-[10px] tabular-nums text-muted-foreground/70 sm:block">
                        {entry.total > 0 ? formatMoney(entry.total).replace("GHS", "").trim() : "—"}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </AdminPanel>
        )}

        {(isInventory || isAdmin) && (
          <AdminPanel
            title="Low stock watch"
            description="Products at or below their low-stock threshold."
            action={
              <Link href="/admin/inventory" className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline">
                Inventory <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
            noPadding
          >
            {lowStockRows.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-success/10 text-success">
                  <Boxes className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-medium text-forest">Stock levels look healthy</p>
                <p className="mt-1 text-[12px] text-muted-foreground">No variants are below their threshold right now.</p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {lowStockRows.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-forest">{row.variant!.product!.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {row.variant!.name} · {row.variant!.sku}
                      </p>
                    </div>
                    <Badge tone={row.quantity <= 0 ? "error" : "warning"}>{row.quantity} left</Badge>
                  </li>
                ))}
              </ul>
            )}
          </AdminPanel>
        )}

        {isSupport && !isAdmin && (
          <AdminPanel
            title="Needs attention"
            description="Conversations waiting for a response."
            action={
              <Link href="/admin/support" className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline">
                Open inbox <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
            noPadding
          >
            {recentSupport.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-muted-foreground">No open conversations right now.</div>
            ) : (
              <ul className="divide-y divide-border">
                {recentSupport.map((c) => (
                  <li key={c.id} className="px-5 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link href={`/admin/support/${c.id}`} className="block truncate text-[13px] font-medium text-forest hover:text-primary">
                          {c.subject}
                        </Link>
                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                          {(c.user as {name?: string} | null)?.name ?? (c as {customerName?: string | null}).customerName ?? "Customer"} · {formatDateTime(c.lastMessageAt)}
                        </p>
                      </div>
                      <Badge tone={c.status === "OPEN" ? "clay" : "warning"}>{c.status === "OPEN" ? "Open" : "Pending"}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </AdminPanel>
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <AdminPanel
          title={isSupport && !isAdmin && !isOrders ? "Recent orders (context)" : "Recent orders"}
          description="Latest orders across the store."
          action={
            <Link href="/admin/orders" className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
          noPadding
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-semibold">Order</th>
                  <th className="px-3 py-3 font-semibold">Customer</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Date</th>
                  <th className="px-5 py-3 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-muted-foreground">
                      No orders yet.
                    </td>
                  </tr>
                ) : (
                  recentOrders.map((order) => (
                    <tr key={order.id} className="transition-colors hover:bg-background/70">
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="font-mono text-[12px] font-semibold text-forest hover:text-primary hover:underline"
                        >
                          {order.orderNumber}
                        </Link>
                      </td>
                      <td className="px-3 py-3.5">
                        <p className="truncate text-forest">{order.user?.name ?? order.customerName}</p>
                        <p className="truncate text-[11px] text-muted-foreground">{order.customerEmail}</p>
                      </td>
                      <td className="px-3 py-3.5">
                        <span className="inline-flex items-center gap-1.5 text-[12px] text-forest">
                          <StatusDot tone={statusTone(order.status)} />
                          {ORDER_STATUS_LABELS[order.status] ?? order.status}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-[12px] text-muted-foreground">{formatDate(order.createdAt)}</td>
                      <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-forest">
                        {formatMoney(Number(order.grandTotal))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </AdminPanel>

        <AdminPanel
          title={isInventory ? "Top products" : "Top sellers"}
          description="By units sold across all orders."
          action={
            <Link href="/admin/products" className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline">
              Products <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
          noPadding
        >
          <ul className="divide-y divide-border">
            {topProducts.length === 0 ? (
              <li className="px-5 py-10 text-center text-sm text-muted-foreground">No product sales yet.</li>
            ) : (
              topProducts.map((product, index) => (
                <li key={product.id} className="flex items-center gap-4 px-5 py-3.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F3EDEA] text-[11px] font-bold text-primary">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/product/${product.slug}`} className="block truncate text-[13px] font-medium text-forest hover:text-primary">
                      {product.name}
                    </Link>
                    <p className="text-[11px] text-muted-foreground">{product.soldCount} sold</p>
                  </div>
                  <span className="text-[13px] font-semibold tabular-nums text-forest">{formatMoney(Number(product.basePrice))}</span>
                </li>
              ))
            )}
          </ul>
        </AdminPanel>
      </div>

      {quickActions.length > 0 && (
        <AdminPanel title="Quick actions" description="Common tasks for your role.">
          <div className="flex flex-wrap gap-2">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-[13px] font-medium text-forest transition-all hover:border-primary/30 hover:bg-primary/[0.03] hover:text-primary"
                >
                  <Icon className="h-4 w-4 text-primary/80" aria-hidden="true" />
                  {action.label}
                </Link>
              );
            })}
          </div>
        </AdminPanel>
      )}
    </div>
  );
}
