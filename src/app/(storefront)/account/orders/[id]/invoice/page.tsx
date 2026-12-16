import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { PrintButton } from "@/components/account/print-button";
import { getOrderForUser } from "@/lib/orders";
import { formatMoney, formatDate } from "@/lib/utils";
import { db } from "@/lib/db";

export const metadata: Metadata = {
  title: "Receipt",
  robots: { index: false, follow: false },
};

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("/account/orders");
  const { id } = await params;
  const order = await getOrderForUser(id, user).catch(() => null);
  if (!order) notFound();

  const settings = await db.orm.public.StoreSettings.where({ id: "default" })
    .first()
    .catch(() => null);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/account/orders/${order.id}`}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-muted-foreground hover:text-forest"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to order
        </Link>
        <PrintButton />
      </div>

      <article className="rounded-2xl border border-border bg-surface p-6 sm:p-10 print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
          <div>
            <p className="font-display text-[26px] leading-none text-forest">Melo&apos;s Spices</p>
            <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Premium botanical spice market</p>
            <p className="mt-3 text-[12px] leading-5 text-muted-foreground">
              {settings?.address ?? "18 Oxford Street, Osu, Accra"}
              <br />
              {settings?.supportEmail ?? "hello@melosspices.com"}
              <br />
              {settings?.supportPhone ?? "+233 20 000 0000"}
            </p>
          </div>
          <div className="text-right">
            <p className="eyebrow">Receipt</p>
            <p className="mt-1 font-mono text-[13px] font-semibold text-forest">{order.orderNumber}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">{formatDate(order.createdAt)}</p>
            <p className="text-[11px] text-muted-foreground">Currency: {order.currency}</p>
          </div>
        </header>

        <section className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <p className="eyebrow">Billed to</p>
            <p className="mt-1.5 text-[13px] font-medium text-forest">{order.customerName}</p>
            <p className="text-[12px] leading-5 text-muted-foreground">{order.customerEmail}</p>
            <p className="text-[12px] leading-5 text-muted-foreground">{order.customerPhone}</p>
          </div>
          <div className="sm:text-right">
            <p className="eyebrow">Delivery</p>
            {order.deliveryAddress ? (
              <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">
                {order.deliveryAddress.line1}
                {order.deliveryAddress.line2 ? `, ${order.deliveryAddress.line2}` : ""}
                <br />
                {order.deliveryAddress.city}, {order.deliveryAddress.region}
                <br />
                {order.deliveryAddress.country}
              </p>
            ) : (
              <p className="mt-1.5 text-[12px] text-muted-foreground">Studio pickup</p>
            )}
            {order.shippingMethod ? (
              <p className="mt-1 text-[11px] text-muted-foreground">{order.shippingMethod.name}</p>
            ) : null}
          </div>
        </section>

        <table className="mt-7 w-full text-left text-[12px]">
          <thead className="border-b border-border text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            <tr>
              <th className="py-2 font-semibold">Item</th>
              <th className="py-2 text-center font-semibold">Qty</th>
              <th className="py-2 text-right font-semibold">Unit</th>
              <th className="py-2 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5">
                  <p className="font-medium text-forest">{item.productName}</p>
                  <p className="text-[10px] text-muted-foreground">{item.variantName} · {item.sku}</p>
                </td>
                <td className="py-2.5 text-center text-muted-foreground">{item.quantity}</td>
                <td className="py-2.5 text-right text-muted-foreground">{formatMoney(Number(item.unitPrice))}</td>
                <td className="py-2.5 text-right font-medium text-forest">{formatMoney(Number(item.lineTotal))}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="ml-auto mt-4 w-full max-w-xs space-y-1.5 text-[12px]">
          <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="text-forest">{formatMoney(Number(order.subtotal))}</dd></div>
          {Number(order.discountTotal) > 0 ? (
            <div className="flex justify-between text-success"><dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt><dd>−{formatMoney(Number(order.discountTotal))}</dd></div>
          ) : null}
          <div className="flex justify-between"><dt className="text-muted-foreground">Delivery</dt><dd className="text-forest">{Number(order.shippingTotal) === 0 ? "Free" : formatMoney(Number(order.shippingTotal))}</dd></div>
          {Number(order.taxTotal) > 0 ? (
            <div className="flex justify-between"><dt className="text-muted-foreground">Tax</dt><dd className="text-forest">{formatMoney(Number(order.taxTotal))}</dd></div>
          ) : null}
          <div className="flex justify-between border-t border-border pt-2 text-[14px] font-semibold text-forest"><dt>Total</dt><dd>{formatMoney(Number(order.grandTotal))}</dd></div>
        </dl>

        <footer className="mt-8 border-t border-border pt-4 text-[11px] leading-5 text-muted-foreground">
          <p>Payment status: {order.paymentStatus.replace(/_/g, " ").toLowerCase()}. This receipt reflects the recorded state of your order at the time it was printed.</p>
          <p className="mt-1">Questions? Reply from your account support centre or email {settings?.supportEmail ?? "hello@melosspices.com"}.</p>
        </footer>
      </article>

    </div>
  );
}
