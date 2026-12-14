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
      <div className="mt-5 flex items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="label-caps">Your basket</p>
          <h1 className="mt-2 font-display text-[34px] leading-tight text-forest sm:text-[42px]">
            {cart.count > 0 ? `${cart.count} item${cart.count === 1 ? "" : "s"}, ready to go` : "Your cart"}
          </h1>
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
