import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Circle, MessageCircle, Package, Truck } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getOrderForUser, customerCanCancel } from "@/lib/orders";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, SHIPMENT_STATUS_LABELS } from "@/lib/constants";
import { formatMoney, formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/card";
import { OrderCancelForm } from "@/components/account/order-cancel-form";

export const metadata: Metadata = {
  title: "Order details",
  robots: { index: false, follow: true },
};

function statusTone(status: string) {
  if (status === "DELIVERED") return "success" as const;
  if (status === "CANCELLED" || status === "FAILED") return "error" as const;
  if (status === "REFUNDED" || status === "REFUND_REQUESTED") return "clay" as const;
  if (status === "PENDING_PAYMENT" || status === "PAYMENT_PROCESSING") return "warning" as const;
  return "forest" as const;
}

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("/account/orders");
  const { id } = await params;

  const order = await getOrderForUser(id, user).catch(() => null);
  if (!order) notFound();

  const latestPayment = order.payments[0] ?? null;
  const canCancel = customerCanCancel(order.status);

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/account/orders"
          className="inline-flex items-center gap-1 text-[13px] font-medium text-muted-foreground hover:text-forest"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> All orders
        </Link>
        <Link
          href={`/account/orders/${order.id}/invoice`}
          className="ml-4 text-[13px] font-medium text-primary hover:underline"
        >
          View receipt
        </Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Order {order.orderNumber}</p>
            <h1 className="mt-2 font-display text-[30px] leading-tight text-forest sm:text-[36px]">
              {ORDER_STATUS_LABELS[order.status] ?? order.status}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">Placed {formatDateTime(order.createdAt)}</p>
          </div>
          <Badge tone={statusTone(order.status)}>{ORDER_STATUS_LABELS[order.status] ?? order.status}</Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-border bg-surface">
            <div className="flex items-center gap-2 border-b border-border px-5 py-3.5">
              <Package className="h-4 w-4 text-primary" />
              <h2 className="font-display text-lg text-forest">Items</h2>
            </div>
            <ul className="divide-y divide-border">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 px-5 py-4">
                  <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-sand">
                    {item.imageUrl ? (
                      <Image src={item.imageUrl} alt={item.productName} fill sizes="56px" className="object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-forest">{item.productName}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.variantName} · {item.sku}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatMoney(Number(item.unitPrice))} × {item.quantity}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-forest">{formatMoney(Number(item.lineTotal))}</p>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 border-t border-border px-5 py-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="text-forest">{formatMoney(Number(order.subtotal))}</dd>
              </div>
              {Number(order.discountTotal) > 0 ? (
                <div className="flex justify-between text-success">
                  <dt>Discount {order.couponCode ? `(${order.couponCode})` : ""}</dt>
                  <dd>−{formatMoney(Number(order.discountTotal))}</dd>
                </div>
              ) : null}
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Delivery</dt>
                <dd className="text-forest">
                  {Number(order.shippingTotal) === 0 ? "Free" : formatMoney(Number(order.shippingTotal))}
                </dd>
              </div>
              {Number(order.taxTotal) > 0 ? (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Tax</dt>
                  <dd className="text-forest">{formatMoney(Number(order.taxTotal))}</dd>
                </div>
              ) : null}
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold text-forest">
                <dt>Total</dt>
                <dd>{formatMoney(Number(order.grandTotal))}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg text-forest">Order timeline</h2>
            <ol className="mt-4 space-y-4">
              {order.statusHistory.length === 0 ? (
                <li className="text-sm text-muted-foreground">No status changes recorded yet.</li>
              ) : (
                order.statusHistory.map((entry, index) => {
                  const last = index === order.statusHistory.length - 1;
                  return (
                    <li key={entry.id} className="flex gap-3">
                      <span className="mt-0.5">
                        {last ? (
                          <CheckCircle2 className="h-4 w-4 text-success" />
                        ) : (
                          <Circle className="h-4 w-4 text-line" />
                        )}
                      </span>
                      <div>
                        <p className="text-[13px] font-medium text-forest">
                          {ORDER_STATUS_LABELS[entry.toStatus] ?? entry.toStatus}
                        </p>
                        <p className="text-[11px] text-muted-foreground">{formatDateTime(entry.createdAt)}</p>
                        {entry.note ? (
                          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{entry.note}</p>
                        ) : null}
                      </div>
                    </li>
                  );
                })
              )}
            </ol>
          </section>

          {canCancel ? <OrderCancelForm orderId={order.id} /> : null}
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg text-forest">Delivery</h2>
            {order.deliveryAddress ? (
              <div className="mt-3 text-sm leading-6 text-muted-foreground">
                <p className="font-medium text-forest">{order.deliveryAddress.fullName}</p>
                <p>{order.deliveryAddress.line1}</p>
                {order.deliveryAddress.line2 ? <p>{order.deliveryAddress.line2}</p> : null}
                <p>
                  {order.deliveryAddress.city}, {order.deliveryAddress.region}
                </p>
                <p>{order.deliveryAddress.phone}</p>
                {order.deliveryAddress.digitalAddress ? (
                  <p className="mt-1 text-xs">GPS: {order.deliveryAddress.digitalAddress}</p>
                ) : null}
                {order.deliveryAddress.deliveryInstructions ? (
                  <p className="mt-2 rounded-lg bg-background px-2.5 py-2 text-xs">
                    {order.deliveryAddress.deliveryInstructions}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">No delivery address on file.</p>
            )}

            {order.shippingMethod ? (
              <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
                {order.shippingMethod.name} · {order.shippingMethod.minDays}–
                {order.shippingMethod.maxDays} business days
              </p>
            ) : null}

            {order.shipment ? (
              <div className="mt-3 rounded-xl bg-background px-3 py-2.5 text-xs text-muted-foreground">
                <p className="flex items-center gap-1.5 font-medium text-forest">
                  <Truck className="h-3.5 w-3.5" /> {order.shipment.carrier}
                </p>
                <p className="mt-1">
                  {SHIPMENT_STATUS_LABELS[order.shipment.status] ?? order.shipment.status}
                  {order.shipment.trackingNumber ? ` · ${order.shipment.trackingNumber}` : ""}
                </p>
              </div>
            ) : null}
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg text-forest">Payment</h2>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Status</dt>
                <dd className="text-forest">
                  {PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Method</dt>
                <dd className="text-forest">
                  {latestPayment?.provider === "CASH_ON_DELIVERY" ? "Cash on delivery" : "Paystack"}
                </dd>
              </div>
              {latestPayment ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Reference</dt>
                  <dd className="max-w-[55%] truncate font-mono text-[11px] text-forest">
                    {latestPayment.reference}
                  </dd>
                </div>
              ) : null}
              {order.paidAt ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Paid</dt>
                  <dd className="text-forest">{formatDateTime(order.paidAt)}</dd>
                </div>
              ) : null}
            </dl>

            {order.status === "REFUND_REQUESTED" ? (
              <p className="mt-3 rounded-lg bg-primary/5 px-3 py-2 text-xs text-primary">
                A refund is being reviewed by our team.
              </p>
            ) : null}
            {order.status === "REFUNDED" ? (
              <p className="mt-3 rounded-lg bg-success/5 px-3 py-2 text-xs text-success">
                This order has been refunded.
              </p>
            ) : null}
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg text-forest">Need help?</h2>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
              Ask about delivery, an item, or a return. Include your order number and our team will pick it
              up.
            </p>
            <Link
              href={`/account/support?order=${order.id}`}
              className="mt-3 inline-flex h-10 items-center gap-2 rounded-full border border-border px-4 text-[13px] font-semibold text-forest hover:bg-primary/5"
            >
              <MessageCircle className="h-4 w-4" /> Contact support
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
