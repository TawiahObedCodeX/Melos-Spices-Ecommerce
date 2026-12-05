import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/errors";
import { getCurrentUser } from "@/lib/auth/session";
import { getCart } from "@/lib/cart";
import { quoteCart } from "@/lib/pricing";
import { checkoutQuoteSchema } from "@/lib/validation/schemas";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "checkout-quote", 60, 60 * 1000);
    const input = await readJson(request, checkoutQuoteSchema);
    const user = await getCurrentUser();
    const cart = await getCart(user);
    const quote = await quoteCart({
      user,
      items: cart.items,
      region: input.region,
      shippingMethodId: input.shippingMethodId,
      couponCode: input.couponCode || null,
    });
    return NextResponse.json({ quote, authenticated: Boolean(user) });
  } catch (error) {
    return errorResponse(error);
  }
}
