import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/errors";
import { getCurrentUser } from "@/lib/auth/session";
import { addToCart, clearCart, getCart } from "@/lib/cart";
import { cartItemSchema } from "@/lib/validation/schemas";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";

export async function GET() {
  try {
    const user = await getCurrentUser();
    const cart = await getCart(user);
    return NextResponse.json({ cart });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "cart", 120, 60 * 1000);
    const input = await readJson(request, cartItemSchema);
    const user = await getCurrentUser();
    const cart = await addToCart(user, input.variantId, input.quantity, input.mode);
    return NextResponse.json({ cart });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE() {
  try {
    await assertSameOrigin();
    const user = await getCurrentUser();
    await clearCart(user);
    return NextResponse.json({ cart: { items: [], count: 0, subtotal: "0.00", hasIssues: false } });
  } catch (error) {
    return errorResponse(error);
  }
}
