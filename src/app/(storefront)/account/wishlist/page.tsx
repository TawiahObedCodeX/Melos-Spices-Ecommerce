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

  const wishlist = await db.orm.public.Wishlist.where({ userId: user.id })
    .include("items", (i) =>
      i
        .orderBy((x) => x.createdAt.desc())
        .include("product", (p) =>
          p
            .include("images", (img) => img.orderBy((x) => x.position.asc()))
            .include("category", (c) => c.select("name"))
            .include("variants", (v) =>
              v
                .where({ isActive: true })
                .orderBy((x) => x.price.asc())
                .limit(1)
                .include("inventory"),
            ),
        ),
    )
    .first();

  const entries = (wishlist?.items ?? [])
    .filter((item) => item.product && !item.product.deletedAt && item.product.status === "ACTIVE")
    .map((item) => {
      const product = item.product!;
      const variant = product.variants[0] ?? null;
      const available = variant
        ? Math.max(0, (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0))
        : 0;
      const image = [...product.images].sort((a, b) => {
        if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
        return a.position - b.position;
      })[0];
      return {
        id: item.id,
        productId: item.productId,
        slug: product.slug,
        name: product.name,
        imageUrl: image?.url ?? null,
        price: (variant?.price ?? product.basePrice).toString(),
        category: product.category?.name ?? "",
        inStock: available > 0,
        variantId: variant?.id ?? null,
      };
    });

  return (
    <div>
      <div className="border-b border-border pb-5">
        <p className="eyebrow">Saved for later</p>
        <h1 className="mt-2 font-display text-[30px] leading-tight text-forest sm:text-[36px]">
          Your wishlist
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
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
