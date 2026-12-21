import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/errors";
import { requireApiUser } from "@/lib/auth/session";
import { cancelOrderByCustomer } from "@/lib/orders";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";

const schema = z.object({
  reason: z.string().trim().min(3, "Tell us why you are cancelling.").max(500),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "order-cancel", 10, 60 * 60 * 1000);
    const user = await requireApiUser();
    const { id } = await context.params;
    const input = await readJson(request, schema);
    const result = await cancelOrderByCustomer({ orderId: id, user, reason: input.reason });
    return NextResponse.json({
      ok: true,
      message: result.paymentWasCaptured
        ? "Order cancelled. A captured payment remains on record and will need refund processing by our team."
        : "Order cancelled. Any reserved stock has been released.",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
