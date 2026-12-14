import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getCart } from "@/lib/cart";
import { CheckoutForm } from "@/components/storefront/checkout-form";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";
import { Alert } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const user = await requireUser("/checkout");
  const cart = await getCart(user);
  if (cart.items.length === 0) redirect("/cart");

  const [settings, addresses] = await Promise.all([
    db.orm.public.StoreSettings.where({ id: "default" }).first(),
    db.orm.public.Address.where({ userId: user.id, deletedAt: null })
      .orderBy((a) => a.createdAt.desc())
      .limit(10)
      .all()
      .then((rows) =>
        rows.sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
      ),
  ]);

  if (!user.emailVerifiedAt) {
    return (
      <div className="container max-w-2xl py-14">
        <Breadcrumbs items={[{ label: "Cart", href: "/cart" }, { label: "Checkout" }]} />
        <h1 className="mt-5 font-display text-3xl text-forest">Verify your email first</h1>
        <div className="mt-4">
          <Alert tone="warning" title="One quick step">
            We require a verified email before checkout so order confirmations and receipts reach the right
            inbox.{" "}
            <Link href="/verify-email" className="font-semibold underline">
              Verify your email address
            </Link>
            .
          </Alert>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-8 lg:py-12">
      <Breadcrumbs items={[{ label: "Cart", href: "/cart" }, { label: "Checkout" }]} />
      <div className="mt-5 border-b border-line pb-6">
        <p className="label-caps">Secure checkout</p>
        <h1 className="mt-2 font-display text-[34px] leading-tight text-forest sm:text-[42px]">
          Delivery, then payment
        </h1>
        <p className="mt-2 max-w-xl text-sm text-stone">
          Review your details and totals. Nothing is charged until you continue to Paystack.
        </p>
      </div>

      <div className="mt-7">
        <CheckoutForm
          user={{ name: user.name, email: user.email, phone: user.phone }}
          addresses={addresses.map((address) => ({
            id: address.id,
            label: address.label,
            fullName: address.fullName,
            phone: address.phone,
            line1: address.line1,
            line2: address.line2,
            city: address.city,
            region: address.region,
            digitalAddress: address.digitalAddress,
            landmark: address.landmark,
            deliveryInstructions: address.deliveryInstructions,
            isDefault: address.isDefault,
          }))}
          codEnabled={Boolean(settings?.codEnabled)}
          paystackEnabled={Boolean(settings?.paystackEnabled)}
        />
      </div>
    </div>
  );
}
