import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getCart } from "@/lib/cart";
import { getStoreSettings } from "@/lib/store-settings";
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
    getStoreSettings(),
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
        <div className="mx-auto mt-5 max-w-xl text-center">
          <h1 className="font-display text-display-sm text-forest">Verify your email first</h1>
          <div className="mt-4 text-left">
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
      </div>
    );
  }

  return (
    <div className="container py-8 lg:py-12">
      <Breadcrumbs items={[{ label: "Cart", href: "/cart" }, { label: "Checkout" }]} />
      <div className="mx-auto mt-5 max-w-2xl border-b border-border pb-7 text-center">
        <p className="eyebrow">Secure checkout</p>
        <h1 className="mt-3 font-display text-display-md text-forest">
          A calm, confident checkout.
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-[15px] leading-7 text-muted-foreground">
          Confirm your delivery details and payment method. You’ll review totals before any payment is completed.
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
