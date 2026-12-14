import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, forbidden } from "@/lib/errors";
import { requireApiUser } from "@/lib/auth/session";
import { findPaymentByReference, verifyAndSettlePayment } from "@/lib/payments";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";

const schema = z.object({ reference: z.string().min(4).max(200) });

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "payment-verify", 30, 10 * 60 * 1000);
    const user = await requireApiUser();
    const { reference } = await readJson(request, schema);

    const payment = await findPaymentByReference(reference);
    if (!payment || !payment.order) return NextResponse.json({ error: "Payment not found." }, { status: 404 });
    if (payment.order.userId !== user.id && !user.isStaff) {
      throw forbidden("This payment belongs to another account.");
    }

    const result = await verifyAndSettlePayment(reference);
    return NextResponse.json({
      ok: true,
      orderNumber: result.orderNumber,
      alreadyProcessed: result.alreadyProcessed,
      redirect: `/checkout/success?order=${encodeURIComponent(result.orderNumber)}`,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
