import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, Package, Truck } from "lucide-react";
import { requireStaffPage, userHasPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { canTransition } from "@/lib/orders";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { Badge } from "@/components/ui/card";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, SHIPMENT_STATUS_LABELS } from "@/lib/constants";
import { formatMoney, formatDateTime } from "@/lib/utils";
import { updateOrderStatusAction, createRefundAction, assignShipmentAction } from "@/app/admin/actions";

export const metadata: Metadata = {
  title: "Order detail",
  robots: { index: false, follow: false },
};

export default async function AdminOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const user = await requireStaffPage(PERMISSIONS.ORDERS_VIEW);
  const [{ id }, query] = await Promise.all([params, searchParams]);

  const order = await db.orm.public.Order.whereUnique({ id })
    .include("items")
    .include("user")
    .include("deliveryAddress")
    .include("shippingMethod")
    .include("payments", (p) => p.orderBy((x) => x.createdAt.desc()))
    .include("refunds", (r) => r.orderBy((x) => x.createdAt.desc()))
    .include("shipment")
    .include("statusHistory", (s) =>
      s.orderBy((x) => x.createdAt.asc()).include("changedBy", (u) => u.select("name")),
    )
    .include("coupon")
    .first();
  if (!order) notFound();

  const canManage = userHasPermission(user, PERMISSIONS.ORDERS_MANAGE);
  const canCancel = userHasPermission(user, PERMISSIONS.ORDERS_CANCEL);
  const canRefund = userHasPermission(user, PERMISSIONS.REFUNDS_MANAGE);
  const nextStatuses = ORDER_STATUSES.filter((status) => canTransition(order.status, status));
  const refunded = order.refunds
    .filter((refund) => ["REQUESTED", "APPROVED", "PROCESSING", "COMPLETED"].includes(refund.status))
    .reduce((sum, refund) => sum + Number(refund.amount), 0);
  const refundable = Math.max(0, Number(order.grandTotal) - refunded);

  return (
    <div>
      <Link href="/admin/orders" className="mb-3 inline-flex items-center gap-1 text-[13px] font-medium text-muted-foreground hover:text-forest">
        <ArrowLeft className="h-3.5 w-3.5" /> All orders
      </Link>
      <AdminPageHeader
        eyebrow={`Order ${order.orderNumber}`}
        title={formatMoney(Number(order.grandTotal))}
        description={`${order.customerName} · ${order.customerEmail} · placed ${formatDateTime(order.createdAt)}`}
        actions={
          <>
            <Badge
              tone={
                order.paymentStatus === "SUCCEEDED"
                  ? "success"
                  : order.paymentStatus === "FAILED"
                    ? "error"
                    : "warning"
              }
            >
              {PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus}
            </Badge>
            <Badge tone={order.status === "CANCELLED" ? "error" : order.status === "DELIVERED" ? "success" : "forest"}>
              {ORDER_STATUS_LABELS[order.status] ?? order.status}
            </Badge>
          </>
        }
      />
      <AdminNotice saved={query.saved} error={query.error} />

      <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <div className="space-y-5">
          <section className="overflow-hidden rounded-2xl border border-border bg-surface">
            <div className="flex items-center gap-2 border-b border-border px-5 py-3.5">
              <Package className="h-4 w-4 text-primary" />
              <h2 className="font-display text-lg text-forest">Items</h2>
            </div>
            <ul className="divide-y divide-border">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 px-5 py-3.5">
                  <div className="relative h-12 w-11 shrink-0 overflow-hidden rounded-md bg-sand">
                    {item.imageUrl ? <Image src={item.imageUrl} alt={item.productName} fill sizes="44px" className="object-cover" /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-forest">{item.productName}</p>
                    <p className="text-[12px] text-muted-foreground">{item.variantName} · {item.sku} · Qty {item.quantity}</p>
                  </div>
                  <p className="text-sm font-semibold text-forest">{formatMoney(Number(item.lineTotal))}</p>
                </li>
              ))}
            </ul>
            <dl className="space-y-1.5 border-t border-border px-5 py-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{formatMoney(Number(order.subtotal))}</dd></div>
              {Number(order.discountTotal) > 0 ? (
                <div className="flex justify-between text-success"><dt>Discount {order.couponCode ? `(${order.couponCode})` : ""}</dt><dd>−{formatMoney(Number(order.discountTotal))}</dd></div>
              ) : null}
              <div className="flex justify-between"><dt className="text-muted-foreground">Delivery</dt><dd>{formatMoney(Number(order.shippingTotal))}</dd></div>
              {Number(order.taxTotal) > 0 ? <div className="flex justify-between"><dt className="text-muted-foreground">Tax</dt><dd>{formatMoney(Number(order.taxTotal))}</dd></div> : null}
              <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold text-forest"><dt>Total</dt><dd>{formatMoney(Number(order.grandTotal))}</dd></div>
              {refunded > 0 ? <div className="flex justify-between text-primary"><dt>Refunded</dt><dd>−{formatMoney(refunded)}</dd></div> : null}
            </dl>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg text-forest">Timeline</h2>
            <ol className="mt-3 space-y-3">
              {order.statusHistory.map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-3 border-b border-border pb-3 last:border-0 last:pb-0">
                  <div>
                    <p className="text-sm font-medium text-forest">{ORDER_STATUS_LABELS[entry.toStatus] ?? entry.toStatus}</p>
                    {entry.note ? <p className="text-[12px] leading-relaxed text-muted-foreground">{entry.note}</p> : null}
                  </div>
                  <div className="text-right text-[12px] text-muted-foreground">
                    <p>{formatDateTime(entry.createdAt)}</p>
                    {entry.changedBy ? <p>{entry.changedBy.name}</p> : null}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg text-forest">Payments</h2>
            {order.payments.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No payment attempts recorded.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border text-[13px]">
                {order.payments.map((payment) => (
                  <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-mono text-[12px] text-forest">{payment.reference}</p>
                      <p className="text-[12px] text-muted-foreground">{payment.provider} · {formatDateTime(payment.createdAt)}</p>
                    </div>
                    <div className="text-right">
                      <Badge tone={payment.status === "SUCCEEDED" ? "success" : payment.status === "FAILED" ? "error" : "warning"}>
                        {PAYMENT_STATUS_LABELS[payment.status] ?? payment.status}
                      </Badge>
                      <p className="mt-1 font-semibold text-forest">{formatMoney(Number(payment.amount))}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {order.refunds.length > 0 ? (
            <section className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="font-display text-lg text-forest">Refunds</h2>
              <ul className="mt-3 divide-y divide-border text-[13px]">
                {order.refunds.map((refund) => (
                  <li key={refund.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="font-medium text-forest">{formatMoney(Number(refund.amount))}</p>
                      <p className="text-[12px] text-muted-foreground">{refund.reason}</p>
                    </div>
                    <Badge tone={refund.status === "COMPLETED" ? "success" : refund.status === "REJECTED" ? "error" : "warning"}>
                      {refund.status}
                    </Badge>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[12px] text-muted-foreground">Remaining refundable balance: {formatMoney(refundable)}</p>
            </section>
          ) : null}
        </div>

        <aside className="space-y-5">
          {canManage ? (
            <section className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="font-display text-lg text-forest">Update status</h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Allowed next steps from {ORDER_STATUS_LABELS[order.status] ?? order.status}.
              </p>
              {nextStatuses.length === 0 ? (
                <p className="mt-3 rounded-lg bg-background px-3 py-2 text-[13px] text-muted-foreground">
                  This order is in a final state.
                </p>
              ) : (
                <form action={updateOrderStatusAction} className="mt-3 space-y-3">
                  <input type="hidden" name="orderId" value={order.id} />
                  <input type="hidden" name="returnTo" value={`/admin/orders/${order.id}`} />
                  <select
                    name="status"
                    required
                    className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
                  >
                    {nextStatuses
                      .filter((status) => canCancel || status !== "CANCELLED")
                      .map((status) => (
                        <option key={status} value={status}>
                          {ORDER_STATUS_LABELS[status] ?? status}
                        </option>
                      ))}
                  </select>
                  <textarea
                    name="note"
                    rows={2}
                    placeholder="Internal note or customer-facing status note"
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                  <input
                    name="cancellationReason"
                    placeholder="Cancellation reason (required only to cancel)"
                    className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
                  />
                  <button type="submit" className="h-10 w-full rounded-full bg-forest text-sm font-semibold text-white">
                    Save status
                  </button>
                </form>
              )}
            </section>
          ) : null}

          {canRefund && refundable > 0 ? (
            <section className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="font-display text-lg text-forest">Log a refund</h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Creates a refund request. Processing the actual Paystack refund remains a manual step, recorded
                in the refunds queue.
              </p>
              <form action={createRefundAction} className="mt-3 space-y-3">
                <input type="hidden" name="orderId" value={order.id} />
                <input type="hidden" name="returnTo" value={`/admin/orders/${order.id}`} />
                <input
                  name="amount"
                  type="number"
                  min="0.01"
                  max={refundable}
                  step="0.01"
                  defaultValue={refundable}
                  required
                  className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
                  aria-label="Refund amount"
                />
                <textarea
                  name="reason"
                  rows={2}
                  required
                  placeholder="Reason for refund"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
                <button type="submit" className="h-10 w-full rounded-full border border-primary/30 text-sm font-semibold text-primary hover:bg-primary/5">
                  Log refund request
                </button>
              </form>
            </section>
          ) : null}

          {canManage ? (
            <section className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="flex items-center gap-2 font-display text-lg text-forest">
                <Truck className="h-4 w-4 text-primary" /> Shipment
              </h2>
              {order.shipment ? (
                <p className="mt-1 text-[12px] text-muted-foreground">
                  {order.shipment.carrier} · {SHIPMENT_STATUS_LABELS[order.shipment.status] ?? order.shipment.status}
                  {order.shipment.trackingNumber ? ` · ${order.shipment.trackingNumber}` : ""}
                </p>
              ) : null}
              <form action={assignShipmentAction} className="mt-3 space-y-2.5">
                <input type="hidden" name="orderId" value={order.id} />
                <input type="hidden" name="returnTo" value={`/admin/orders/${order.id}`} />
                <input
                  name="carrier"
                  defaultValue={order.shipment?.carrier ?? "Melo's Express"}
                  placeholder="Carrier"
                  className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
                />
                <input
                  name="trackingNumber"
                  defaultValue={order.shipment?.trackingNumber ?? ""}
                  placeholder="Tracking number"
                  className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
                />
                <textarea
                  name="notes"
                  rows={2}
                  defaultValue={order.shipment?.notes ?? ""}
                  placeholder="Courier notes"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
                <button type="submit" className="h-10 w-full rounded-full border border-forest/25 text-sm font-semibold text-forest hover:bg-primary/5">
                  Save shipment
                </button>
              </form>
            </section>
          ) : null}

          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg text-forest">Customer & delivery</h2>
            <div className="mt-2 text-sm leading-6 text-muted-foreground">
              <p className="font-medium text-forest">{order.user.name}</p>
              <p>{order.user.email}</p>
              <p>{order.user.phone ?? "No phone on account"}</p>
            </div>
            {order.deliveryAddress ? (
              <div className="mt-3 border-t border-border pt-3 text-sm leading-6 text-muted-foreground">
                <p className="font-medium text-forest">{order.deliveryAddress.fullName}</p>
                <p>{order.deliveryAddress.line1}</p>
                {order.deliveryAddress.line2 ? <p>{order.deliveryAddress.line2}</p> : null}
                <p>{order.deliveryAddress.city}, {order.deliveryAddress.region}</p>
                <p>{order.deliveryAddress.phone}</p>
                {order.deliveryAddress.digitalAddress ? <p>GPS: {order.deliveryAddress.digitalAddress}</p> : null}
              </div>
            ) : null}
            {order.shippingMethod ? (
              <p className="mt-3 border-t border-border pt-3 text-[12px] text-muted-foreground">
                {order.shippingMethod.name} · {order.shippingMethod.minDays}–{order.shippingMethod.maxDays} days
              </p>
            ) : null}
            {order.notes ? (
              <p className="mt-2 rounded-lg bg-background px-2.5 py-2 text-[12px] text-muted-foreground">Customer note: {order.notes}</p>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}
