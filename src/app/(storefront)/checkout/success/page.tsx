import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { CheckCircle2, Clock3, Package } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants";
import { formatMoney, formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/card";
import { PaymentVerifyButton } from "@/components/storefront/payment-verify-button";

export const metadata: Metadata = {
  title: "Order confirmation",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const { order: orderNumber } = await searchParams;
  const user = await getCurrentUser();

  const order =
    orderNumber && user
      ? await db.orm.public.Order.where({ orderNumber, userId: user.id })
          .include("items")
          .include("deliveryAddress")
          .include("shippingMethod")
          .include("payments", (p) => p.orderBy((x) => x.createdAt.desc()).limit(1))
          .include("statusHistory", (s) => s.orderBy((x) => x.createdAt.asc()))
          .first()
      : null;

  if (!order) {
    return (
      <div className="container max-w-2xl py-14">
        <div className="rounded-[2rem] border border-line bg-surface p-8 text-center">
          <h1 className="font-display text-3xl text-forest">Order not found</h1>
          <p className="mt-2 text-sm text-stone">
            We could not find that order on this account. Check your order history or contact support with
            your order number.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/account/orders" className="rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-cream">
              My orders
            </Link>
            <Link href="/contact" className="rounded-full border border-forest/25 px-5 py-2.5 text-sm font-semibold text-forest">
              Contact us
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const payment = order.payments[0] ?? null;
  const isPaid = order.paymentStatus === "SUCCEEDED";
  const isCod = payment?.provider === "CASH_ON_DELIVERY";

  return (
    <div className="container max-w-3xl py-10 lg:py-14">
      <div className="rounded-[2rem] border border-line bg-surface p-6 shadow-soft sm:p-9">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span
              className={`inline-flex h-11 w-11 items-center justify-center rounded-full ${
                isPaid ? "bg-success/10 text-success" : "bg-warning/15 text-warning"
              }`}
            >
              {isPaid ? <CheckCircle2 className="h-6 w-6" /> : <Clock3 className="h-6 w-6" />}
            </span>
            <p className="mt-4 label-caps">Order {order.orderNumber}</p>
            <h1 className="mt-2 font-display text-[32px] leading-tight text-forest sm:text-[38px]">
              {isPaid
                ? "Payment received. Thank you."
                : isCod
                  ? "Order confirmed — pay on delivery."
                  : "Order received, payment pending."}
            </h1>
            <p className="mt-2 max-w-lg text-sm leading-7 text-stone">
              {isPaid
                ? `We have emailed a receipt to ${order.customerEmail}. Your spices are being prepared for packing.`
                : isCod
                  ? `We will prepare your order and collect payment when it arrives. A confirmation went to ${order.customerEmail}.`
                  : "If you completed payment, it may take a moment to confirm. Use the button below to check."}
            </p>
          </div>
          <Badge tone={isPaid ? "success" : "warning"}>
            {ORDER_STATUS_LABELS[order.status] ?? order.status}
          </Badge>
        </div>

        {!isPaid && payment && payment.provider === "PAYSTACK" && payment.status !== "FAILED" ? (
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3">
            <p className="flex-1 text-[13px] text-warning">
              We have not received a verified confirmation from Paystack for this order yet.
            </p>
            <PaymentVerifyButton reference={payment.reference} />
          </div>
        ) : null}

        <div className="mt-7 grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone">Delivery</p>
            <div className="mt-2 text-sm leading-6 text-ink">
              <p className="font-medium">{order.customerName}</p>
              {order.deliveryAddress ? (
                <>
                  <p>{order.deliveryAddress.line1}</p>
                  {order.deliveryAddress.line2 ? <p>{order.deliveryAddress.line2}</p> : null}
                  <p>
                    {order.deliveryAddress.city}, {order.deliveryAddress.region}
                  </p>
                  <p>{order.deliveryAddress.phone}</p>
                </>
              ) : null}
              <p className="mt-2 text-stone">{order.shippingMethod?.name ?? "Delivery method on file"}</p>
            </div>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone">Payment</p>
            <dl className="mt-2 space-y-1.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-stone">Method</dt>
                <dd className="text-ink">{isCod ? "Cash on delivery" : "Paystack"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-stone">Status</dt>
                <dd className="text-ink">{PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-stone">Placed</dt>
                <dd className="text-ink">{formatDateTime(order.createdAt)}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="mt-7 border-t border-line pt-6">
          <p className="flex items-center gap-2 font-display text-lg text-forest">
            <Package className="h-4 w-4" /> Your order
          </p>
          <ul className="mt-3 divide-y divide-line">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 py-3">
                <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-sand">
                  {item.imageUrl ? <Image src={item.imageUrl} alt={item.productName} fill sizes="48px" className="object-cover" /> : null}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-ink">{item.productName}</p>
                  <p className="text-xs text-stone">
                    {item.variantName} · Qty {item.quantity}
                  </p>
                </div>
                <p className="text-[13px] font-semibold text-forest">{formatMoney(Number(item.lineTotal))}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-stone">Subtotal</dt>
              <dd>{formatMoney(Number(order.subtotal))}</dd>
            </div>
            {Number(order.discountTotal) > 0 ? (
              <div className="flex justify-between text-success">
                <dt>Discount {order.couponCode ? `(${order.couponCode})` : ""}</dt>
                <dd>−{formatMoney(Number(order.discountTotal))}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-stone">Delivery</dt>
              <dd>{Number(order.shippingTotal) === 0 ? "Free" : formatMoney(Number(order.shippingTotal))}</dd>
            </div>
            {Number(order.taxTotal) > 0 ? (
              <div className="flex justify-between">
                <dt className="text-stone">Tax</dt>
                <dd>{formatMoney(Number(order.taxTotal))}</dd>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold text-forest">
              <dt>Total</dt>
              <dd>{formatMoney(Number(order.grandTotal))}</dd>
            </div>
          </dl>
        </div>

        <div className="mt-7 flex flex-wrap gap-3">
          <Link href={`/account/orders/${order.id}`} className="rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-cream">
            View order details
          </Link>
          <Link href="/shop" className="rounded-full border border-forest/25 px-5 py-2.5 text-sm font-semibold text-forest">
            Continue shopping
          </Link>
          <Link href="/account/support" className="rounded-full px-5 py-2.5 text-sm font-semibold text-stone hover:text-forest">
            Need help?
          </Link>
        </div>
      </div>
    </div>
  );
}
