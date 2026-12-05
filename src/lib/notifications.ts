import "server-only";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/env";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { orderStatusEmail, sendEmail } from "@/lib/email";
import { logger } from "@/lib/logger";
import { absoluteUrl } from "@/lib/utils";

export async function createInAppNotification(input: {
  userId: string;
  title: string;
  body: string;
  template: string;
  dedupeKey?: string;
}) {
  if (input.dedupeKey) {
    const existing = await db.notification.findUnique({ where: { dedupeKey: input.dedupeKey } });
    if (existing) return existing;
  }
  return db.notification.create({
    data: {
      userId: input.userId,
      channel: "IN_APP",
      template: input.template,
      title: input.title,
      body: input.body,
      status: "PENDING",
      dedupeKey: input.dedupeKey,
    },
  });
}

const STATUS_MESSAGES: Record<string, string> = {
  PAID: "We have received your payment. Your order is being prepared with care.",
  CONFIRMED: "Your order has been confirmed and sent to our fulfilment team.",
  PROCESSING: "Our team is packing your spices.",
  PACKED: "Your order is packed and ready for dispatch.",
  SHIPPED: "Your order has left our Accra studio and is on its way.",
  OUT_FOR_DELIVERY: "Your order is out for delivery today.",
  DELIVERED: "Your order has been delivered. We hope you enjoy every pinch.",
  CANCELLED: "Your order has been cancelled.",
  REFUND_REQUESTED: "We have received your refund request and will review it shortly.",
  REFUNDED: "Your refund has been processed.",
  FAILED: "We could not process your order. Please contact our team.",
};

export async function notifyOrderStatus(params: {
  orderId: string;
  orderNumber: string;
  userId: string;
  email: string;
  name: string;
  status: string;
  note?: string | null;
}) {
  const statusLabel = ORDER_STATUS_LABELS[params.status] ?? params.status;
  let message = STATUS_MESSAGES[params.status] ?? `Your order status is now ${statusLabel}.`;
  if (params.status === "CANCELLED" && params.note) {
    message = `Your order has been cancelled. Reason: ${params.note}`;
  }
  if (params.status === "DELIVERED" && params.note) {
    message = `${message} ${params.note}`;
  }

  const dedupeKey = `order:${params.orderId}:status:${params.status}`;
  try {
    await createInAppNotification({
      userId: params.userId,
      title: `Order ${params.orderNumber}: ${statusLabel}`,
      body: message,
      template: `order.${params.status.toLowerCase()}`,
      dedupeKey,
    });
  } catch (error) {
    logger.error("Could not create in-app order notification", {
      orderId: params.orderId,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  const template = orderStatusEmail(
    params.name,
    params.orderNumber,
    statusLabel,
    message,
    absoluteUrl(`/account/orders/${params.orderId}`),
  );
  await sendEmail({
    to: params.email,
    userId: params.userId,
    subject: template.subject,
    html: template.html,
    text: template.text,
    template: `order.${params.status.toLowerCase()}`,
    dedupeKey: `email:${dedupeKey}`,
  }).catch((error: unknown) => {
    logger.error("Order email failed", {
      orderId: params.orderId,
      error: error instanceof Error ? error.message : String(error),
    });
  });
}

export async function notifyWelcome(userId: string, email: string, name: string) {
  const dedupeKey = `welcome:${userId}`;
  await createInAppNotification({
    userId,
    title: "Welcome to Melo's Spices",
    body: "Your account is ready. Explore our single-origin spices, blends and gift sets.",
    template: "account.welcome",
    dedupeKey,
  }).catch(() => undefined);
  await sendEmail({
    to: email,
    userId,
    subject: "Welcome to Melo's Spices",
    template: "account.welcome",
    dedupeKey: `email:${dedupeKey}`,
    text: `Hi ${name}, welcome to Melo's Spices. Your account is ready at ${appUrl}/shop`,
    html: `<p>Hi ${name}, welcome to Melo's Spices.</p><p>Your account is ready. <a href="${appUrl}/shop">Explore the spice market</a>.</p>`,
  }).catch(() => undefined);
}
