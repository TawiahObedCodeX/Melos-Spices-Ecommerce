import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { AppError, conflict, errorResponse, notFound } from "@/lib/errors";
import { requireApiUser } from "@/lib/auth/session";
import { reviewSchema } from "@/lib/validation/schemas";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";
import { audit } from "@/lib/auth/audit";

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "review", 10, 60 * 60 * 1000);
    const user = await requireApiUser();
    const input = await readJson(request, reviewSchema);

    const product = await db.product.findUnique({ where: { id: input.productId }, select: { id: true } });
    if (!product) throw notFound("Product not found.");

    let orderItemId: string | null = null;
    let verified = false;

    if (input.orderItemId) {
      const item = await db.orderItem.findUnique({
        where: { id: input.orderItemId },
        include: { order: { select: { userId: true, status: true } }, review: true },
      });
      if (!item || item.order.userId !== user.id) throw notFound("Order item not found.");
      if (item.review) throw conflict("You have already reviewed this purchase.");
      if (!["PAID", "CONFIRMED", "PROCESSING", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(item.order.status)) {
        throw new AppError("You can review this item once your order has been paid for.", {
          status: 422,
          code: "ORDER_NOT_ELIGIBLE",
        });
      }
      orderItemId = item.id;
      verified = true;
    } else {
      const existing = await db.productReview.findFirst({
        where: { productId: input.productId, userId: user.id, deletedAt: null },
      });
      if (existing) throw conflict("You have already reviewed this product.");
      const deliveredItem = await db.orderItem.findFirst({
        where: {
          productId: input.productId,
          order: { userId: user.id, status: { in: ["DELIVERED", "SHIPPED", "OUT_FOR_DELIVERY"] } },
        },
      });
      verified = Boolean(deliveredItem);
    }

    const review = await db.productReview.create({
      data: {
        productId: input.productId,
        userId: user.id,
        orderItemId,
        rating: input.rating,
        title: input.title || null,
        body: input.body,
        status: "PENDING",
        isVerifiedPurchase: verified,
      },
    });

    await audit({
      actorId: user.id,
      action: "review.submitted",
      entityType: "ProductReview",
      entityId: review.id,
      metadata: { productId: input.productId, rating: input.rating },
    });

    return NextResponse.json({
      ok: true,
      message: "Thank you — your review has been submitted for moderation.",
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await assertSameOrigin();
    const user = await requireApiUser();
    const body = (await request.json()) as { reviewId?: string; body?: string; rating?: number; title?: string };
    if (!body.reviewId) throw new AppError("Review id is required.", { status: 422 });
    const review = await db.productReview.findUnique({ where: { id: body.reviewId } });
    if (!review || review.userId !== user.id) throw notFound("Review not found.");
    if (review.status === "APPROVED") {
      throw conflict("Approved reviews cannot be edited. Contact support if something is wrong.");
    }
    await db.productReview.update({
      where: { id: review.id },
      data: {
        body: typeof body.body === "string" ? body.body.slice(0, 2000) : review.body,
        title: typeof body.title === "string" ? body.title.slice(0, 120) : review.title,
        rating: typeof body.rating === "number" && body.rating >= 1 && body.rating <= 5 ? body.rating : review.rating,
      },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
