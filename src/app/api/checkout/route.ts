import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { AppError, errorResponse } from "@/lib/errors";
import { requireApiUser } from "@/lib/auth/session";
import { getCart } from "@/lib/cart";
import { quoteCart } from "@/lib/pricing";
import { createOrder, releaseOrderReservation } from "@/lib/orders";
import { checkoutSchema } from "@/lib/validation/schemas";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";
import { initializeTransaction } from "@/lib/paystack";
import { toPesewas } from "@/lib/money";
import { absoluteUrl } from "@/lib/utils";
import { env } from "@/lib/env";
import { audit } from "@/lib/auth/audit";

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "checkout", 20, 60 * 60 * 1000);
    const user = await requireApiUser();
    if (!user.emailVerifiedAt) {
      throw new AppError("Verify your email address before checking out.", {
        status: 403,
        code: "EMAIL_UNVERIFIED",
      });
    }

    const input = await readJson(request, checkoutSchema);
    const cart = await getCart(user);
    if (cart.items.length === 0) throw new AppError("Your cart is empty.", { status: 409, code: "CART_EMPTY" });

    const quote = await quoteCart({
      user,
      items: cart.items,
      region: input.region,
      shippingMethodId: input.shippingMethodId,
      couponCode: input.couponCode || null,
    });

    const order = await createOrder({ user, input, cart: cart.items, quote });

    if (order.paymentProvider === "CASH_ON_DELIVERY") {
      await db.orm.public.CartItem.where((ci) => ci.cart.some({ userId: user.id })).deleteAndCount();
      return NextResponse.json({
        ok: true,
        orderNumber: order.orderNumber,
        redirect: `/checkout/success?order=${encodeURIComponent(order.orderNumber)}`,
        provider: "CASH_ON_DELIVERY",
      });
    }

    try {
      const callback = env.PAYSTACK_CALLBACK_URL || absoluteUrl("/checkout/callback");
      const initialized = await initializeTransaction({
        email: input.email,
        amountPesewas: toPesewas(order.total),
        reference: order.paymentReference,
        callbackUrl: callback,
        metadata: { orderNumber: order.orderNumber, orderId: order.orderId },
      });
      await db.orm.public.Payment.where({ reference: order.paymentReference }).update({
        authorizationUrl: initialized.authorization_url,
        accessCode: initialized.access_code,
        status: "PROCESSING",
      });
      await audit({
        actorId: user.id,
        action: "payment.initialized",
        entityType: "Payment",
        metadata: { orderNumber: order.orderNumber, reference: order.paymentReference },
      });
      return NextResponse.json({
        ok: true,
        orderNumber: order.orderNumber,
        redirect: initialized.authorization_url,
        provider: "PAYSTACK",
      });
    } catch (error) {
      // Never leave stock reserved or an order dangling if the provider init fails.
      await db.orm.public.Payment.where({ reference: order.paymentReference }).updateAndCount({
        status: "FAILED",
        failureReason: "Could not initialise Paystack checkout.",
      });
      await db.orm.public.Order.where({ id: order.orderId }).updateAndCount({
        status: "FAILED",
        paymentStatus: "FAILED",
      });
      await releaseOrderReservation(order.orderId, "Payment could not be initialised");
      throw error;
    }
  } catch (error) {
    return errorResponse(error);
  }
}
