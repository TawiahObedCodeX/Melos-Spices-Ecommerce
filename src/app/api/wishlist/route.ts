import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { errorResponse } from "@/lib/errors";
import { requireApiUser } from "@/lib/auth/session";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";

const schema = z.object({
  productId: z.string().min(1),
  variantId: z.string().optional().or(z.literal("")),
});

async function getWishlistId(userId: string): Promise<string> {
  const existing = await db.orm.public.Wishlist.where({ userId }).select("id").first();
  if (existing) return existing.id;
  const created = await db.orm.public.Wishlist.select("id").create({ userId });
  return created.id;
}

export async function GET() {
  try {
    const user = await requireApiUser();
    const wishlist = await db.orm.public.Wishlist.where({ userId: user.id })
      .include("items", (i) =>
        i.orderBy((x) => x.createdAt.desc()).include("product", (p) =>
          p
            .include("images", (img) => img.orderBy((x) => x.position.asc()))
            .include("variants", (v) =>
              v.where({ isActive: true }).orderBy((x) => x.price.asc()).limit(1).include("inventory"),
            )
            .include("category", (c) => c.select("name", "slug")),
        ),
      )
      .first();
    return NextResponse.json({
      items: (wishlist?.items ?? []).flatMap((item) => {
        const product = item.product;
        if (!product) return [];
        const image = product.images.find((img) => img.isPrimary) ?? product.images[0];
        const variant = product.variants[0];
        return [
          {
            id: item.id,
            productId: item.productId,
            slug: product.slug,
            name: product.name,
            imageUrl: image?.url ?? null,
            price: (variant?.price ?? product.basePrice).toString(),
            category: product.category?.name ?? "",
            inStock: (variant?.inventory?.quantity ?? 0) > (variant?.inventory?.reserved ?? 0),
          },
        ];
      }),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

/** Toggles a product in the signed-in user's wishlist. */
export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "wishlist", 60, 60 * 1000);
    const user = await requireApiUser();
    const input = await readJson(request, schema);

    const product = await db.orm.public.Product.where({ id: input.productId }).select("id").first();
    if (!product) return NextResponse.json({ error: "Product not found." }, { status: 404 });

    const wishlistId = await getWishlistId(user.id);
    const existing = await db.orm.public.WishlistItem.where({
      wishlistId,
      productId: input.productId,
    }).first();

    if (existing) {
      await db.orm.public.WishlistItem.where({ id: existing.id }).delete();
      return NextResponse.json({ wishlisted: false });
    }

    await db.orm.public.WishlistItem.create({
      wishlistId,
      productId: input.productId,
      variantId: input.variantId || null,
    });
    return NextResponse.json({ wishlisted: true });
  } catch (error) {
    return errorResponse(error);
  }
}
