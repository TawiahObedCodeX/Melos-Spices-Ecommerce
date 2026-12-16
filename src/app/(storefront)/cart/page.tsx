import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth/session";
import { getCart } from "@/lib/cart";
import { db } from "@/lib/db";
import { CartView } from "@/components/storefront/cart-view";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";

export const metadata: Metadata = {
  title: "Your cart",
  description: "Review the spices in your cart before checkout.",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

export default async function CartPage() {
  const user = await getCurrentUser();
  const [cart, settings] = await Promise.all([
    getCart(user),
    db.orm.public.StoreSettings.where({ id: "default" }).first(),
  ]);

  return (
    <div className="container py-8 lg:py-12">
      <Breadcrumbs items={[{ label: "Cart" }]} />
      <div className="mt-5 flex items-end justify-between gap-4 border-b border-border pb-7">
        <div className="max-w-2xl">
          <p className="eyebrow">Your cart</p>
          <h1 className="mt-3 font-display text-display-md text-forest">
            {cart.count > 0 ? `${cart.count} item${cart.count === 1 ? "" : "s"} in your basket` : "Your cart is ready when you are"}
          </h1>
          <p className="mt-3 text-[15px] leading-7 text-muted-foreground">Review your selections before checkout. Beautiful meals start with the right details.</p>
        </div>
      </div>

      <div className="mt-7">
        <CartView
          initialCart={{
            items: cart.items.map((line) => ({
              variantId: line.variantId,
              productId: line.productId,
              slug: line.slug,
              name: line.name,
              variantName: line.variantName,
              imageUrl: line.imageUrl,
              unitPrice: line.unitPrice,
              compareAtPrice: line.compareAtPrice,
              quantity: line.quantity,
              available: line.available,
              lineTotal: line.lineTotal,
              isShort: line.isShort,
            })),
            count: cart.count,
            subtotal: cart.subtotal,
            hasIssues: cart.hasIssues,
          }}
          authenticated={Boolean(user)}
          freeShippingThreshold={settings?.freeShippingThreshold ? Number(settings.freeShippingThreshold) : null}
        />
      </div>
    </div>
  );
}
