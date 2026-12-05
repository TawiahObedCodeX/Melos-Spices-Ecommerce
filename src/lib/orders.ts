import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError, conflict, forbidden, notFound } from "@/lib/errors";
import { roundMoney } from "@/lib/money";
import { logger } from "@/lib/logger";
import { audit } from "@/lib/auth/audit";
import { notifyOrderStatus } from "@/lib/notifications";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { env } from "@/lib/env";
import type { SessionUser } from "@/lib/auth/session";
import type { CartLine } from "@/lib/cart";
import type { Quote } from "@/lib/pricing";
import type { CheckoutInput } from "@/lib/validation/schemas";

const TRANSITIONS: Record<string, string[]> = {
  PENDING_PAYMENT: ["PAYMENT_PROCESSING", "PAID", "CANCELLED", "FAILED"],
  PAYMENT_PROCESSING: ["PAID", "FAILED", "CANCELLED"],
  PAID: ["CONFIRMED", "CANCELLED", "REFUND_REQUESTED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["PACKED", "CANCELLED"],
  PACKED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY", "DELIVERED"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: ["REFUND_REQUESTED"],
  REFUND_REQUESTED: ["REFUNDED", "DELIVERED"],
  CANCELLED: [],
  REFUNDED: [],
  FAILED: ["CANCELLED"],
};

const CUSTOMER_CANCELLABLE = new Set(["PENDING_PAYMENT", "PAID", "CONFIRMED", "PROCESSING"]);

export function canTransition(from: string, to: string): boolean {
  return (TRANSITIONS[from] ?? []).includes(to);
}

export function customerCanCancel(status: string): boolean {
  return CUSTOMER_CANCELLABLE.has(status);
}

function randomSuffix(length = 5) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let output = "";
  for (let i = 0; i < length; i += 1) {
    output += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return output;
}

export async function generateOrderNumber(): Promise<string> {
  const date = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = `MLS-${date}-${randomSuffix()}`;
    const exists = await db.order.findUnique({ where: { orderNumber: candidate }, select: { id: true } });
    if (!exists) return candidate;
  }
  return `MLS-${date}-${randomSuffix(8)}`;
}

function paymentReference(orderNumber: string) {
  return `melos_${orderNumber.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${randomSuffix(6).toLowerCase()}`;
}

function dec(value: Prisma.Decimal | string | number) {
  return new Prisma.Decimal(value);
}

export interface CreateOrderResult {
  orderId: string;
  orderNumber: string;
  paymentReference: string;
  paymentProvider: "PAYSTACK" | "CASH_ON_DELIVERY";
  total: string;
  status: string;
}

export async function createOrder(params: {
  user: SessionUser;
  input: CheckoutInput;
  cart: CartLine[];
  quote: Quote;
}): Promise<CreateOrderResult> {
  const { user, input, cart, quote } = params;
  if (cart.length === 0) throw conflict("Your cart is empty.");
  if (quote.items.length !== cart.length) throw conflict("Your cart changed. Please review it again.");

  const shipping = await db.shippingMethod.findUnique({
    where: { id: input.shippingMethodId },
    select: { id: true, isPickup: true },
  });
  if (!shipping) throw notFound("That delivery method is unavailable.");

  const orderNumber = await generateOrderNumber();
  const reference = paymentReference(orderNumber);
  const provider = input.paymentProvider;
  const isCod = provider === "CASH_ON_DELIVERY";

  if (isCod) {
    const settings = await db.storeSettings.findUnique({ where: { id: "default" } });
    if (!settings?.codEnabled) {
      throw new AppError("Cash on delivery is not available right now.", {
        status: 422,
        code: "COD_DISABLED",
      });
    }
  } else if (!env.PAYSTACK_SECRET_KEY) {
    throw new AppError(
      "Online payment is not configured on this deployment. Choose cash on delivery or contact us.",
      { status: 503, code: "PAYMENT_UNAVAILABLE" },
    );
  }

  const subtotal = dec(quote.subtotal);
  const discount = dec(quote.discount);
  const shippingTotal = dec(quote.shipping);
  const taxTotal = dec(quote.tax);
  const grandTotal = dec(quote.total);

  const result = await db.$transaction(async (tx) => {
    // Reserve stock with a conditional update so concurrent checkouts cannot oversell.
    for (const item of quote.items) {
      const updated = await tx.$executeRaw`
        UPDATE "Inventory"
        SET "reserved" = "reserved" + ${item.quantity}
        WHERE "variantId" = ${item.variantId}
          AND ("quantity" - "reserved") >= ${item.quantity}
      `;
      if (updated === 0) {
        throw conflict(`${item.name} (${item.variantName}) just sold out. Please adjust your cart.`);
      }
      const inventory = await tx.inventory.findUnique({ where: { variantId: item.variantId } });
      if (inventory) {
        await tx.inventoryTransaction.create({
          data: {
            inventoryId: inventory.id,
            type: "RESERVATION",
            quantity: item.quantity,
            note: `Reserved for order ${orderNumber}`,
          },
        });
      }
    }

    if (quote.coupon) {
      const updated = await tx.$executeRaw`
        UPDATE "Coupon"
        SET "usedCount" = "usedCount" + 1
        WHERE "id" = ${quote.coupon.id}
          AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")
      `;
      if (updated === 0) throw conflict("That coupon has just reached its usage limit.");
    }

    const order = await tx.order.create({
      data: {
        orderNumber,
        userId: user.id,
        status: isCod ? "CONFIRMED" : "PENDING_PAYMENT",
        paymentStatus: "PENDING",
        subtotal,
        discountTotal: discount,
        shippingTotal,
        taxTotal,
        grandTotal,
        currency: "GHS",
        couponId: quote.coupon?.id ?? null,
        couponCode: quote.coupon?.code ?? null,
        shippingMethodId: shipping.id,
        customerEmail: input.email,
        customerName: input.fullName,
        customerPhone: input.phone,
        notes: input.notes || null,
        items: {
          create: quote.items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            productName: item.name,
            variantName: item.variantName,
            sku: `${item.slug}-${item.variantId.slice(-6)}`,
            unitPrice: dec(item.unitPrice),
            quantity: item.quantity,
            lineTotal: dec(item.lineTotal),
            imageUrl: item.imageUrl,
          })),
        },
        deliveryAddress: {
          create: {
            fullName: input.fullName,
            phone: input.phone,
            line1: input.line1,
            line2: input.line2 || null,
            city: input.city,
            region: input.region,
            country: "Ghana",
            digitalAddress: input.digitalAddress || null,
            landmark: input.landmark || null,
            deliveryInstructions: input.deliveryInstructions || null,
          },
        },
        statusHistory: {
          create: {
            toStatus: isCod ? "CONFIRMED" : "PENDING_PAYMENT",
            note: isCod ? "Order placed with cash on delivery" : "Order created, awaiting payment",
          },
        },
        payments: {
          create: {
            provider,
            status: "PENDING",
            reference,
            amount: grandTotal,
            currency: "GHS",
            channel: isCod ? "cash" : null,
          },
        },
      },
    });

    if (quote.coupon) {
      await tx.couponUsage.create({
        data: { couponId: quote.coupon.id, userId: user.id, orderId: order.id },
      });
    }

    if (input.saveAddress) {
      const existing = await tx.address.findFirst({
        where: { userId: user.id, line1: input.line1, city: input.city, deletedAt: null },
      });
      if (!existing) {
        const count = await tx.address.count({ where: { userId: user.id, deletedAt: null } });
        if (count < 10) {
          await tx.address.create({
            data: {
              userId: user.id,
              label: "Checkout address",
              fullName: input.fullName,
              phone: input.phone,
              line1: input.line1,
              line2: input.line2 || null,
              city: input.city,
              region: input.region,
              digitalAddress: input.digitalAddress || null,
              landmark: input.landmark || null,
              deliveryInstructions: input.deliveryInstructions || null,
              isDefault: count === 0,
            },
          });
        }
      }
    }

    return order;
  });

  await audit({
    actorId: user.id,
    action: "order.created",
    entityType: "Order",
    entityId: result.id,
    metadata: { orderNumber, total: grandTotal.toString(), provider },
  });

  if (isCod) {
    await notifyOrderStatus({
      orderId: result.id,
      orderNumber,
      userId: user.id,
      email: input.email,
      name: input.fullName,
      status: "CONFIRMED",
      note: "We will collect payment on delivery.",
    }).catch(() => undefined);
  }

  return {
    orderId: result.id,
    orderNumber,
    paymentReference: reference,
    paymentProvider: provider,
    total: grandTotal.toString(),
    status: result.status,
  };
}

/** Release reserved stock exactly once. Safe to call for unpaid cancelled/failed orders. */
export async function releaseOrderReservation(orderId: string, note: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order || order.reservationReleased) return;

    const claimed = await tx.order.updateMany({
      where: { id: orderId, reservationReleased: false },
      data: { reservationReleased: true },
    });
    if (claimed.count === 0) return;

    for (const item of order.items) {
      if (!item.variantId) continue;
      await tx.$executeRaw`
        UPDATE "Inventory"
        SET "reserved" = GREATEST("reserved" - ${item.quantity}, 0)
        WHERE "variantId" = ${item.variantId}
      `;
      const inventory = await tx.inventory.findUnique({ where: { variantId: item.variantId } });
      if (inventory) {
        await tx.inventoryTransaction.create({
          data: {
            inventoryId: inventory.id,
            type: "RESERVATION_RELEASE",
            quantity: -item.quantity,
            note,
            orderId,
          },
        });
      }
    }

    if (order.couponId) {
      await tx.couponUsage.deleteMany({ where: { orderId } });
      await tx.coupon.updateMany({
        where: { id: order.couponId, usedCount: { gt: 0 } },
        data: { usedCount: { decrement: 1 } },
      });
    }
  });
}

async function deductInventoryForOrder(orderId: string, orderNumber: string) {
  await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) return;

    for (const item of order.items) {
      if (!item.variantId) continue;
      await tx.$executeRaw`
        UPDATE "Inventory"
        SET "quantity" = GREATEST("quantity" - ${item.quantity}, 0),
            "reserved" = GREATEST("reserved" - ${item.quantity}, 0)
        WHERE "variantId" = ${item.variantId}
      `;
      const inventory = await tx.inventory.findUnique({ where: { variantId: item.variantId } });
      if (inventory) {
        await tx.inventoryTransaction.create({
          data: {
            inventoryId: inventory.id,
            type: "DEDUCTION",
            quantity: -item.quantity,
            note: `Fulfilled order ${orderNumber}`,
            orderId,
          },
        });
      }
      if (item.productId) {
        await tx.product.update({
          where: { id: item.productId },
          data: { soldCount: { increment: item.quantity } },
        });
      }
    }

    await tx.order.update({ where: { id: orderId }, data: { reservationReleased: true } });
  });
}

export interface PaymentVerification {
  status: "success" | "failed" | "pending";
  amount?: number;
  currency?: string;
  channel?: string;
  transactionId?: string;
  raw?: unknown;
}

/**
 * Idempotent payment settlement. Only ever moves an order to PAID after the
 * provider confirms the exact amount and currency.
 */
export async function settlePayment(reference: string, verification: PaymentVerification) {
  const payment = await db.payment.findUnique({
    where: { reference },
    include: {
      order: {
        include: {
          items: true,
          user: { select: { id: true, email: true, name: true } },
        },
      },
    },
  });
  if (!payment) throw notFound("Payment reference not found.");

  if (payment.status === "SUCCEEDED") {
    return { alreadyProcessed: true, orderId: payment.orderId, orderNumber: payment.order.orderNumber };
  }

  if (verification.status === "pending") {
    await db.payment.update({
      where: { id: payment.id },
      data: { status: "PROCESSING", rawPayload: (verification.raw as Prisma.InputJsonValue) ?? undefined },
    });
    return { alreadyProcessed: false, orderId: payment.orderId, orderNumber: payment.order.orderNumber };
  }

  if (verification.status === "failed") {
    await db.$transaction([
      db.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          failureReason: "Provider reported a failed transaction.",
          rawPayload: (verification.raw as Prisma.InputJsonValue) ?? undefined,
        },
      }),
      db.order.update({
        where: { id: payment.orderId },
        data: {
          paymentStatus: "FAILED",
          status: payment.order.status === "PENDING_PAYMENT" ? "FAILED" : payment.order.status,
          statusHistory: {
            create: {
              fromStatus: payment.order.status,
              toStatus: payment.order.status === "PENDING_PAYMENT" ? "FAILED" : payment.order.status,
              note: "Payment failed at the provider.",
            },
          },
        },
      }),
    ]);
    await releaseOrderReservation(payment.orderId, "Payment failed — reservation released");
    return { alreadyProcessed: false, orderId: payment.orderId, orderNumber: payment.order.orderNumber };
  }

  const paidAmount = typeof verification.amount === "number" ? verification.amount : null;
  const expected = Number(payment.amount);
  if (paidAmount !== null && Math.abs(paidAmount - expected) > 0.009) {
    logger.error("Payment amount mismatch", {
      reference,
      expected,
      received: paidAmount,
      orderId: payment.orderId,
    });
    await db.payment.update({
      where: { id: payment.id },
      data: {
        status: "FAILED",
        failureReason: `Amount mismatch: expected ${expected}, received ${paidAmount}.`,
        rawPayload: (verification.raw as Prisma.InputJsonValue) ?? undefined,
      },
    });
    throw new AppError("The payment amount did not match the order total.", {
      status: 422,
      code: "PAYMENT_MISMATCH",
    });
  }
  if (verification.currency && verification.currency.toUpperCase() !== payment.currency.toUpperCase()) {
    throw new AppError("The payment currency did not match the order currency.", {
      status: 422,
      code: "PAYMENT_MISMATCH",
    });
  }

  const now = new Date();
  await db.$transaction(async (tx) => {
    const claimed = await tx.payment.updateMany({
      where: { id: payment.id, status: { not: "SUCCEEDED" } },
      data: {
        status: "SUCCEEDED",
        paidAt: now,
        channel: verification.channel ?? payment.channel,
        providerTransactionId: verification.transactionId ?? payment.providerTransactionId,
        rawPayload: (verification.raw as Prisma.InputJsonValue) ?? undefined,
        failureReason: null,
      },
    });
    if (claimed.count === 0) return;

    const order = payment.order;
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: "PAID",
        paymentStatus: "SUCCEEDED",
        paidAt: now,
        statusHistory: {
          create: {
            fromStatus: order.status,
            toStatus: "PAID",
            note: "Payment verified with Paystack",
          },
        },
      },
    });
    await tx.cartItem.deleteMany({ where: { cart: { userId: order.userId } } });
  });

  await deductInventoryForOrder(payment.orderId, payment.order.orderNumber);

  await notifyOrderStatus({
    orderId: payment.orderId,
    orderNumber: payment.order.orderNumber,
    userId: payment.order.user.id,
    email: payment.order.customerEmail,
    name: payment.order.customerName,
    status: "PAID",
  }).catch(() => undefined);

  await audit({
    action: "payment.succeeded",
    entityType: "Payment",
    entityId: payment.id,
    metadata: { reference, orderNumber: payment.order.orderNumber, amount: expected },
  });

  return { alreadyProcessed: false, orderId: payment.orderId, orderNumber: payment.order.orderNumber };
}

export async function transitionOrder(params: {
  orderId: string;
  toStatus: string;
  actor: SessionUser;
  note?: string | null;
  cancellationReason?: string | null;
}) {
  const { orderId, toStatus, actor, note, cancellationReason } = params;
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { items: true, user: { select: { id: true } } },
  });
  if (!order) throw notFound("Order not found.");
  if (order.status === toStatus) return order;
  if (!canTransition(order.status, toStatus)) {
    throw conflict(
      `An order cannot move from ${ORDER_STATUS_LABELS[order.status]} to ${ORDER_STATUS_LABELS[toStatus]}.`,
    );
  }
  if (toStatus === "CANCELLED" && !cancellationReason?.trim()) {
    throw new AppError("A cancellation reason is required.", {
      status: 422,
      code: "CANCELLATION_REASON_REQUIRED",
    });
  }

  const now = new Date();
  const data: Prisma.OrderUpdateInput = {
    status: toStatus as never,
    statusHistory: {
      create: {
        fromStatus: order.status,
        toStatus: toStatus as never,
        note: note || null,
        changedById: actor.id,
      },
    },
  };
  if (toStatus === "DELIVERED") {
    data.deliveredAt = now;
    data.paymentStatus = order.paymentStatus === "PENDING" ? "SUCCEEDED" : order.paymentStatus;
  }
  if (toStatus === "CANCELLED") {
    data.cancelledAt = now;
    data.cancellationReason = cancellationReason;
    data.paymentStatus =
      order.paymentStatus === "SUCCEEDED" ? "REFUNDED" : order.paymentStatus === "PENDING" ? "ABANDONED" : order.paymentStatus;
  }

  await db.$transaction(async (tx) => {
    await tx.order.update({ where: { id: orderId }, data });
    if (toStatus === "SHIPPED" || toStatus === "OUT_FOR_DELIVERY" || toStatus === "DELIVERED") {
      await tx.shipment.upsert({
        where: { orderId },
        update: {
          status:
            toStatus === "DELIVERED"
              ? "DELIVERED"
              : toStatus === "OUT_FOR_DELIVERY"
                ? "OUT_FOR_DELIVERY"
                : "IN_TRANSIT",
          shippedAt: toStatus === "SHIPPED" ? now : undefined,
          deliveredAt: toStatus === "DELIVERED" ? now : undefined,
        },
        create: {
          orderId,
          status:
            toStatus === "DELIVERED"
              ? "DELIVERED"
              : toStatus === "OUT_FOR_DELIVERY"
                ? "OUT_FOR_DELIVERY"
                : "IN_TRANSIT",
          shippedAt: now,
          deliveredAt: toStatus === "DELIVERED" ? now : undefined,
          trackingNumber: `MLS-TRK-${randomSuffix(8)}`,
        },
      });
    }
  });

  if (toStatus === "CANCELLED" || toStatus === "FAILED") {
    await releaseOrderReservation(orderId, `Order ${toStatus.toLowerCase()}`);
    await db.payment.updateMany({
      where: { orderId, status: { in: ["PENDING", "PROCESSING"] } },
      data: { status: "ABANDONED" },
    });
  }

  await notifyOrderStatus({
    orderId,
    orderNumber: order.orderNumber,
    userId: order.user.id,
    email: order.customerEmail,
    name: order.customerName,
    status: toStatus,
    note: cancellationReason || note,
  }).catch(() => undefined);

  await audit({
    actorId: actor.id,
    action: "order.status_changed",
    entityType: "Order",
    entityId: orderId,
    metadata: { from: order.status, to: toStatus, note: note ?? null },
  });

  return order;
}

export async function cancelOrderByCustomer(params: {
  orderId: string;
  user: SessionUser;
  reason: string;
}) {
  const order = await db.order.findUnique({ where: { id: params.orderId } });
  if (!order) throw notFound("Order not found.");
  if (order.userId !== params.user.id) throw forbidden("This is not your order.");
  if (!customerCanCancel(order.status)) {
    throw conflict("This order can no longer be cancelled online. Please contact support.");
  }

  await db.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancellationReason: params.reason,
        statusHistory: {
          create: {
            fromStatus: order.status,
            toStatus: "CANCELLED",
            note: params.reason,
            changedById: params.user.id,
          },
        },
      },
    });
  });
  await releaseOrderReservation(order.id, "Customer cancelled order");
  await db.payment.updateMany({
    where: { orderId: order.id, status: { in: ["PENDING", "PROCESSING"] } },
    data: { status: "ABANDONED" },
  });
  if (order.paymentStatus === "SUCCEEDED") {
    await db.order.update({ where: { id: order.id }, data: { paymentStatus: "REFUNDED" } });
  }
  await notifyOrderStatus({
    orderId: order.id,
    orderNumber: order.orderNumber,
    userId: order.userId,
    email: order.customerEmail,
    name: order.customerName,
    status: "CANCELLED",
    note: params.reason,
  }).catch(() => undefined);
  await audit({
    actorId: params.user.id,
    action: "order.cancelled_by_customer",
    entityType: "Order",
    entityId: order.id,
    metadata: { reason: params.reason },
  });
}

export async function getOrderForUser(orderId: string, user: SessionUser) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      items: true,
      deliveryAddress: true,
      statusHistory: { orderBy: { createdAt: "asc" } },
      payments: { orderBy: { createdAt: "desc" } },
      shipment: true,
      refunds: { orderBy: { createdAt: "desc" } },
      shippingMethod: true,
      coupon: true,
    },
  });
  if (!order) throw notFound("Order not found.");
  if (order.userId !== user.id && !user.isStaff) throw forbidden("This is not your order.");
  return order;
}

export async function refreshOrderRating(productId: string) {
  const aggregate = await db.productReview.aggregate({
    where: { productId, status: "APPROVED", deletedAt: null },
    _avg: { rating: true },
    _count: { _all: true },
  });
  await db.product.update({
    where: { id: productId },
    data: {
      ratingAverage: roundMoney(aggregate._avg.rating ?? 0),
      ratingCount: aggregate._count._all,
    },
  });
}
