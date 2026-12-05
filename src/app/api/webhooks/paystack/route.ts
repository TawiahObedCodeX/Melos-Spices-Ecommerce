import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { verifyWebhookSignature } from "@/lib/paystack";
import { settlePayment } from "@/lib/orders";
import { fromPesewas } from "@/lib/money";
import { audit } from "@/lib/auth/audit";

interface PaystackEvent {
  event: string;
  data: {
    reference: string;
    status: string;
    amount: number;
    currency: string;
    channel?: string | null;
    id?: number;
  };
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  if (!verifyWebhookSignature(rawBody, signature)) {
    logger.warn("Rejected Paystack webhook with invalid signature");
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: PaystackEvent;
  try {
    event = JSON.parse(rawBody) as PaystackEvent;
  } catch {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  try {
    const reference = event.data?.reference;
    if (!reference) return NextResponse.json({ received: true });

    if (event.event === "charge.success") {
      await settlePayment(reference, {
        status: "success",
        amount: Number(fromPesewas(event.data.amount)),
        currency: event.data.currency,
        channel: event.data.channel ?? undefined,
        transactionId: event.data.id ? String(event.data.id) : undefined,
        raw: event,
      });
      await audit({
        action: "payment.webhook_settled",
        entityType: "Payment",
        metadata: { reference, event: event.event },
      });
    } else if (event.event === "charge.failed") {
      await settlePayment(reference, { status: "failed", raw: event });
    } else {
      logger.info("Unhandled Paystack webhook event", { event: event.event, reference });
    }

    // Paystack retries on non-2xx, so acknowledge even when we ignore an event.
    return NextResponse.json({ received: true });
  } catch (error) {
    logger.error("Paystack webhook processing failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    // Returning 500 lets Paystack retry; settlement is idempotent.
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
