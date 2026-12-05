import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { WishlistGrid } from "@/components/account/wishlist-grid";

export const metadata: Metadata = {
  title: "Your wishlist",
  robots: { index: false, follow: true },
};

export default async function WishlistPage() {
  const user = await requireUser("/account/wishlist");

  const wishlist = await db.wishlist.findUnique({
    where: { userId: user.id },
    include: {
      items: {
        orderBy: { createdAt: "desc" },
        include: {
          product: {
            include: {
              images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }], take: 1 },
              category: { select: { name: true } },
              variants: {
                where: { isActive: true },
                orderBy: { price: "asc" },
                take: 1,
                include: { inventory: true },
              },
            },
          },
        },
      },
    },
  });

  const entries = (wishlist?.items ?? [])
    .filter((item) => !item.product.deletedAt && item.product.status === "ACTIVE")
    .map((item) => {
      const variant = item.product.variants[0] ?? null;
      const available = variant
        ? Math.max(0, (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0))
        : 0;
      return {
        id: item.id,
        productId: item.productId,
        slug: item.product.slug,
        name: item.product.name,
        imageUrl: item.product.images[0]?.url ?? null,
        price: (variant?.price ?? item.product.basePrice).toString(),
        category: item.product.category.name,
        inStock: available > 0,
        variantId: variant?.id ?? null,
      };
    });

  return (
    <div>
      <div className="border-b border-line pb-5">
        <p className="label-caps">Saved for later</p>
        <h1 className="mt-2 font-display text-[30px] leading-tight text-forest sm:text-[36px]">
          Your wishlist
        </h1>
        <p className="mt-1.5 text-sm text-stone">
          {entries.length} saved spice{entries.length === 1 ? "" : "s"}. Add them to your cart whenever you
          are ready.
        </p>
      </div>
      <div className="mt-6">
        <WishlistGrid items={entries} />
      </div>
    </div>
  );
}
