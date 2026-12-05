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
  const existing = await db.wishlist.findUnique({ where: { userId }, select: { id: true } });
  if (existing) return existing.id;
  const created = await db.wishlist.create({ data: { userId }, select: { id: true } });
  return created.id;
}

export async function GET() {
  try {
    const user = await requireApiUser();
    const wishlist = await db.wishlist.findUnique({
      where: { userId: user.id },
      include: {
        items: {
          orderBy: { createdAt: "desc" },
          include: {
            product: {
              include: {
                images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }], take: 1 },
                variants: { where: { isActive: true }, orderBy: { price: "asc" }, take: 1, include: { inventory: true } },
                category: { select: { name: true, slug: true } },
              },
            },
          },
        },
      },
    });
    return NextResponse.json({
      items: (wishlist?.items ?? []).map((item) => ({
        id: item.id,
        productId: item.productId,
        slug: item.product.slug,
        name: item.product.name,
        imageUrl: item.product.images[0]?.url ?? null,
        price: (item.product.variants[0]?.price ?? item.product.basePrice).toString(),
        category: item.product.category.name,
        inStock: (item.product.variants[0]?.inventory?.quantity ?? 0) > (item.product.variants[0]?.inventory?.reserved ?? 0),
      })),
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

    const product = await db.product.findUnique({ where: { id: input.productId }, select: { id: true } });
    if (!product) return NextResponse.json({ error: "Product not found." }, { status: 404 });

    const wishlistId = await getWishlistId(user.id);
    const existing = await db.wishlistItem.findUnique({
      where: { wishlistId_productId: { wishlistId, productId: input.productId } },
    });

    if (existing) {
      await db.wishlistItem.delete({ where: { id: existing.id } });
      return NextResponse.json({ wishlisted: false });
    }

    await db.wishlistItem.create({
      data: {
        wishlistId,
        productId: input.productId,
        variantId: input.variantId || null,
      },
    });
    return NextResponse.json({ wishlisted: true });
  } catch (error) {
    return errorResponse(error);
  }
}
