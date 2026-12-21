import "server-only";
import { db } from "@/lib/db";
import { getStoreSettings } from "@/lib/store-settings";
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

import {
  canTransitionOrder,
  customerCanCancelOrder,
  isPaymentAmountMismatch,
  paymentStatusAfterCancellation,
} from "@/lib/orders.logic";

type Mutator = { create: (row: unknown) => unknown };

export function canTransition(from: string, to: string): boolean {
  return canTransitionOrder(from, to);
}

export function customerCanCancel(status: string): boolean {
  return customerCanCancelOrder(status);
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
    const exists = await db.orm.public.Order.where({ orderNumber: candidate }).select("id").first();
    if (!exists) return candidate;
  }
  return `MLS-${date}-${randomSuffix(8)}`;
}

function paymentReference(orderNumber: string) {
  return `melos_${orderNumber.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${randomSuffix(6).toLowerCase()}`;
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
  if (quote.items.length !== cart.length)
    throw conflict("Your cart changed. Please review it again.");

  const shipping = await db.orm.public.ShippingMethod.where({ id: input.shippingMethodId })
    .select("id", "isPickup")
    .first();
  if (!shipping) throw notFound("That delivery method is unavailable.");

  const orderNumber = await generateOrderNumber();
  const reference = paymentReference(orderNumber);
  const provider = input.paymentProvider;
  const isCod = provider === "CASH_ON_DELIVERY";

  if (isCod) {
    const settings = await getStoreSettings();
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

  const subtotal = quote.subtotal;
  const discount = quote.discount;
  const shippingTotal = quote.shipping;
  const taxTotal = quote.tax;
  const grandTotal = quote.total;

  const result = await db.transaction(async (tx) => {
    // Reserve stock with a conditional update so concurrent checkouts cannot oversell.
    for (const item of quote.items) {
      const updated = await tx.execute(
        tx.raw.sql`
          UPDATE "Inventory"
          SET "reserved" = "reserved" + ${item.quantity}
          WHERE "variantId" = ${item.variantId}
            AND ("quantity" - "reserved") >= ${item.quantity}
        `
          .affectedCount()
          .build(),
      );
      if (updated.affectedRows === 0) {
        throw conflict(
          `${item.name} (${item.variantName}) just sold out. Please adjust your cart.`,
        );
      }
      const inventory = await tx.orm.public.Inventory.where({ variantId: item.variantId }).first();
      if (inventory) {
        await tx.orm.public.InventoryTransaction.create({
          inventoryId: inventory.id,
          type: "RESERVATION",
          quantity: item.quantity,
          note: `Reserved for order ${orderNumber}`,
        });
      }
    }

    if (quote.coupon) {
      const updated = await tx.execute(
        tx.raw.sql`
          UPDATE "Coupon"
          SET "usedCount" = "usedCount" + 1
          WHERE "id" = ${quote.coupon.id}
            AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")
        `
          .affectedCount()
          .build(),
      );
      if (updated.affectedRows === 0)
        throw conflict("That coupon has just reached its usage limit.");
    }

    const order = await tx.orm.public.Order.create({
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
      items: (r) =>
        r.create(
          quote.items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            productName: item.name,
            variantName: item.variantName,
            sku: `${item.slug}-${item.variantId.slice(-6)}`,
            unitPrice: item.unitPrice,
            quantity: item.quantity,
            lineTotal: item.lineTotal,
            imageUrl: item.imageUrl,
          })),
        ),
      deliveryAddress: (r) =>
        r.create({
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
        }),
      statusHistory: (r) =>
        r.create({
          toStatus: isCod ? "CONFIRMED" : "PENDING_PAYMENT",
          note: isCod ? "Order placed with cash on delivery" : "Order created, awaiting payment",
        }),
      payments: (r) =>
        r.create({
          provider,
          status: "PENDING",
          reference,
          amount: grandTotal,
          currency: "GHS",
          channel: isCod ? "cash" : null,
        }),
    });

    if (quote.coupon) {
      await tx.orm.public.CouponUsage.create({
        couponId: quote.coupon.id,
        userId: user.id,
        orderId: order.id,
      });
    }

    if (input.saveAddress) {
      const existing = await tx.orm.public.Address.where({
        userId: user.id,
        line1: input.line1,
        city: input.city,
        deletedAt: null,
      }).first();
      if (!existing) {
        const count = await tx.orm.public.Address.where({
          userId: user.id,
          deletedAt: null,
        }).aggregate((a) => ({ count: a.count() }));
        if (count.count < 10) {
          await tx.orm.public.Address.create({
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
            isDefault: count.count === 0,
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
    metadata: { orderNumber, total: grandTotal, provider },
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
    total: grandTotal,
    status: result.status,
  };
}

/** Release reserved stock exactly once. Safe to call for unpaid cancelled/failed orders. */
export async function releaseOrderReservation(orderId: string, note: string): Promise<void> {
  await db.transaction(async (tx) => {
    const order = await tx.orm.public.Order.where({ id: orderId }).include("items").first();
    if (!order || order.reservationReleased) return;

    const claimed = await tx.orm.public.Order.where({
      id: orderId,
      reservationReleased: false,
    }).updateAndCount({
      reservationReleased: true,
    });
    if (claimed === 0) return;

    for (const item of order.items) {
      if (!item.variantId) continue;
      await tx.execute(
        tx.raw.sql`
          UPDATE "Inventory"
          SET "reserved" = GREATEST("reserved" - ${item.quantity}, 0)
          WHERE "variantId" = ${item.variantId}
        `
          .affectedCount()
          .build(),
      );
      const inventory = await tx.orm.public.Inventory.where({ variantId: item.variantId }).first();
      if (inventory) {
        await tx.orm.public.InventoryTransaction.create({
          inventoryId: inventory.id,
          type: "RESERVATION_RELEASE",
          quantity: -item.quantity,
          note,
          orderId,
        });
      }
    }

    if (order.couponId) {
      await tx.orm.public.CouponUsage.where({ orderId }).deleteAndCount();
      await tx.orm.public.Coupon.where({ id: order.couponId })
        .where((c) => c.usedCount.gt(0))
        .updateAll((c, { fns }) => ({
          usedCount: fns.raw`${c.usedCount} - ${1}`.returns("pg/int4@1"),
        }));
    }
  });
}

async function deductInventoryForOrder(orderId: string, orderNumber: string) {
  await db.transaction(async (tx) => {
    const order = await tx.orm.public.Order.where({ id: orderId }).include("items").first();
    // Only deduct once. reservationReleased is false while stock is reserved for an unpaid/undeducted order.
    if (!order || order.reservationReleased) return;

    const claimed = await tx.orm.public.Order.where({
      id: orderId,
      reservationReleased: false,
    }).updateAndCount({
      reservationReleased: true,
    });
    if (claimed === 0) return;

    for (const item of order.items) {
      if (!item.variantId) continue;
      await tx.execute(
        tx.raw.sql`
          UPDATE "Inventory"
          SET "quantity" = GREATEST("quantity" - ${item.quantity}, 0),
              "reserved" = GREATEST("reserved" - ${item.quantity}, 0)
          WHERE "variantId" = ${item.variantId}
        `
          .affectedCount()
          .build(),
      );
      const inventory = await tx.orm.public.Inventory.where({ variantId: item.variantId }).first();
      if (inventory) {
        await tx.orm.public.InventoryTransaction.create({
          inventoryId: inventory.id,
          type: "DEDUCTION",
          quantity: -item.quantity,
          note: `Fulfilled order ${orderNumber}`,
          orderId,
        });
      }
      if (item.productId) {
        await tx.orm.public.Product.where({ id: item.productId }).updateAll((p, { fns }) => ({
          soldCount: fns.raw`${p.soldCount} + ${item.quantity}`.returns("pg/int4@1"),
        }));
      }
    }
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
  const payment = await db.orm.public.Payment.where({ reference })
    .include("order", (o) =>
      o.include("items").include("user", (u) => u.select("id", "email", "name")),
    )
    .first();
  if (!payment) throw notFound("Payment reference not found.");
  const order = payment.order;
  if (!order) throw notFound("Order not found.");
  const orderUser = order.user;
  if (!orderUser) throw notFound("Order user not found.");

  if (payment.status === "SUCCEEDED") {
    return { alreadyProcessed: true, orderId: payment.orderId, orderNumber: order.orderNumber };
  }

  // Do not settle payments for orders that were already cancelled/refunded.
  if (["CANCELLED", "REFUNDED"].includes(order.status)) {
    await db.orm.public.Payment.where({ id: payment.id }).update({
      status: verification.status === "success" ? "SUCCEEDED" : "FAILED",
      failureReason:
        verification.status === "success"
          ? "Provider confirmed payment after the order was cancelled/refunded. Manual reconciliation required."
          : "Provider reported failure for a cancelled/refunded order.",
      rawPayload: (verification.raw as never) ?? undefined,
    });
    logger.error("Payment settlement blocked for cancelled/refunded order", {
      reference,
      orderId: order.id,
      orderStatus: order.status,
      verificationStatus: verification.status,
    });
    return { alreadyProcessed: true, orderId: payment.orderId, orderNumber: order.orderNumber };
  }

  if (verification.status === "pending") {
    await db.orm.public.Payment.where({ id: payment.id }).update({
      status: "PROCESSING",
      rawPayload: (verification.raw as never) ?? undefined,
    });
    return { alreadyProcessed: false, orderId: payment.orderId, orderNumber: order.orderNumber };
  }

  if (verification.status === "failed") {
    await db.transaction(async (tx) => {
      await tx.orm.public.Payment.where({ id: payment.id }).update({
        status: "FAILED",
        failureReason: "Provider reported a failed transaction.",
        rawPayload: (verification.raw as never) ?? undefined,
      });
      await tx.orm.public.Order.where({ id: payment.orderId }).update({
        paymentStatus: "FAILED",
        status: order.status === "PENDING_PAYMENT" ? "FAILED" : order.status,
        statusHistory: (r) =>
          r.create({
            fromStatus: order.status,
            toStatus: order.status === "PENDING_PAYMENT" ? "FAILED" : order.status,
            note: "Payment failed at the provider.",
          }),
      });
    });
    await releaseOrderReservation(payment.orderId, "Payment failed — reservation released");
    return { alreadyProcessed: false, orderId: payment.orderId, orderNumber: order.orderNumber };
  }

  const paidAmount = typeof verification.amount === "number" ? verification.amount : null;
  const expected = Number(payment.amount);
  if (paidAmount !== null && isPaymentAmountMismatch(expected, paidAmount)) {
    logger.error("Payment amount mismatch", {
      reference,
      expected,
      received: paidAmount,
      orderId: payment.orderId,
    });
    await db.transaction(async (tx) => {
      await tx.orm.public.Payment.where({ id: payment.id }).update({
        status: "FAILED",
        failureReason: `Amount mismatch: expected ${expected}, received ${paidAmount}.`,
        rawPayload: (verification.raw as never) ?? undefined,
      });
      await tx.orm.public.Order.where({ id: payment.orderId }).update({
        paymentStatus: "FAILED",
        status: order.status === "PENDING_PAYMENT" ? "FAILED" : order.status,
        statusHistory: (r) =>
          r.create({
            fromStatus: order.status,
            toStatus: order.status === "PENDING_PAYMENT" ? "FAILED" : order.status,
            note: "Payment amount did not match the order total.",
          }),
      });
    });
    await releaseOrderReservation(
      payment.orderId,
      "Payment amount mismatch — reservation released",
    );
    throw new AppError("The payment amount did not match the order total.", {
      status: 422,
      code: "PAYMENT_MISMATCH",
    });
  }
  if (
    verification.currency &&
    verification.currency.toUpperCase() !== payment.currency.toUpperCase()
  ) {
    logger.error("Payment currency mismatch", {
      reference,
      expected: payment.currency,
      received: verification.currency,
      orderId: payment.orderId,
    });
    await db.transaction(async (tx) => {
      await tx.orm.public.Payment.where({ id: payment.id }).update({
        status: "FAILED",
        failureReason: `Currency mismatch: expected ${payment.currency}, received ${verification.currency}.`,
        rawPayload: (verification.raw as never) ?? undefined,
      });
      await tx.orm.public.Order.where({ id: payment.orderId }).update({
        paymentStatus: "FAILED",
        status: order.status === "PENDING_PAYMENT" ? "FAILED" : order.status,
        statusHistory: (r) =>
          r.create({
            fromStatus: order.status,
            toStatus: order.status === "PENDING_PAYMENT" ? "FAILED" : order.status,
            note: "Payment currency did not match the order currency.",
          }),
      });
    });
    await releaseOrderReservation(
      payment.orderId,
      "Payment currency mismatch — reservation released",
    );
    throw new AppError("The payment currency did not match the order currency.", {
      status: 422,
      code: "PAYMENT_MISMATCH",
    });
  }

  const now = new Date();
  let claimedSuccess = false;
  await db.transaction(async (tx) => {
    const claimed = await tx.orm.public.Payment.where({ id: payment.id })
      .where((p) => p.status.neq("SUCCEEDED"))
      .updateAndCount({
        status: "SUCCEEDED",
        paidAt: now,
        channel: verification.channel ?? payment.channel,
        providerTransactionId: verification.transactionId ?? payment.providerTransactionId,
        rawPayload: (verification.raw as never) ?? undefined,
        failureReason: null,
      });
    if (claimed === 0) return;
    claimedSuccess = true;

    await tx.orm.public.Order.where({ id: order.id }).update({
      status: "PAID",
      paymentStatus: "SUCCEEDED",
      paidAt: now,
      statusHistory: (r) =>
        r.create({
          fromStatus: order.status,
          toStatus: "PAID",
          note: "Payment verified with Paystack",
        }),
    });
    await tx.orm.public.CartItem.where((ci) =>
      ci.cart.some({ userId: order.userId }),
    ).deleteAndCount();
  });

  if (!claimedSuccess) {
    return { alreadyProcessed: true, orderId: payment.orderId, orderNumber: order.orderNumber };
  }

  await deductInventoryForOrder(payment.orderId, order.orderNumber);

  await notifyOrderStatus({
    orderId: payment.orderId,
    orderNumber: order.orderNumber,
    userId: orderUser.id,
    email: order.customerEmail,
    name: order.customerName,
    status: "PAID",
  }).catch(() => undefined);

  await audit({
    action: "payment.succeeded",
    entityType: "Payment",
    entityId: payment.id,
    metadata: { reference, orderNumber: order.orderNumber, amount: expected },
  });

  return { alreadyProcessed: false, orderId: payment.orderId, orderNumber: order.orderNumber };
}

export async function transitionOrder(params: {
  orderId: string;
  toStatus: string;
  actor: SessionUser;
  note?: string | null;
  cancellationReason?: string | null;
}) {
  const { orderId, toStatus, actor, note, cancellationReason } = params;
  const order = await db.orm.public.Order.where({ id: orderId })
    .include("items")
    .include("user", (u) => u.select("id"))
    .first();
  if (!order) throw notFound("Order not found.");
  if (!order.user) throw notFound("Order user not found.");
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
  const data: {
    status: string;
    statusHistory: (r: Mutator) => unknown;
    deliveredAt?: Date;
    paymentStatus?: string;
    cancelledAt?: Date;
    cancellationReason?: string | null;
  } = {
    status: toStatus,
    statusHistory: (r) =>
      r.create({
        fromStatus: order.status,
        toStatus,
        note: note || null,
        changedById: actor.id,
      }),
  };
  if (toStatus === "DELIVERED") {
    data.deliveredAt = now;
    data.paymentStatus = order.paymentStatus === "PENDING" ? "SUCCEEDED" : order.paymentStatus;
  }
  if (toStatus === "CANCELLED") {
    data.cancelledAt = now;
    data.cancellationReason = cancellationReason ?? null;
    // Never mark a captured payment as refunded automatically. Refunds must be
    // recorded through the refund workflow so finance/audit records stay truthful.
    data.paymentStatus = paymentStatusAfterCancellation(order.paymentStatus);
  }

  await db.transaction(async (tx) => {
    await tx.orm.public.Order.where({ id: orderId }).update(data as never);
    if (toStatus === "SHIPPED" || toStatus === "OUT_FOR_DELIVERY" || toStatus === "DELIVERED") {
      const shipmentStatus =
        toStatus === "DELIVERED"
          ? "DELIVERED"
          : toStatus === "OUT_FOR_DELIVERY"
            ? "OUT_FOR_DELIVERY"
            : "IN_TRANSIT";
      const existingShipment = await tx.orm.public.Shipment.where({ orderId }).first();
      if (existingShipment) {
        await tx.orm.public.Shipment.where({ id: existingShipment.id }).update({
          status: shipmentStatus,
          shippedAt: toStatus === "SHIPPED" ? now : undefined,
          deliveredAt: toStatus === "DELIVERED" ? now : undefined,
        });
      } else {
        await tx.orm.public.Shipment.create({
          orderId,
          status: shipmentStatus,
          shippedAt: now,
          deliveredAt: toStatus === "DELIVERED" ? now : undefined,
          trackingNumber: `MLS-TRK-${randomSuffix(8)}`,
        });
      }
    }
  });

  if (toStatus === "CANCELLED" || toStatus === "FAILED") {
    await releaseOrderReservation(orderId, `Order ${toStatus.toLowerCase()}`);
    await db.orm.public.Payment.where({ orderId })
      .where((p) => p.status.in(["PENDING", "PROCESSING"]))
      .updateAndCount({ status: "ABANDONED" });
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
}): Promise<{ paymentWasCaptured: boolean }> {
  const order = await db.orm.public.Order.where({ id: params.orderId }).first();
  if (!order) throw notFound("Order not found.");
  if (order.userId !== params.user.id) throw forbidden("This is not your order.");
  if (!customerCanCancel(order.status)) {
    throw conflict("This order can no longer be cancelled online. Please contact support.");
  }

  await db.transaction(async (tx) => {
    await tx.orm.public.Order.where({ id: order.id }).update({
      status: "CANCELLED",
      cancelledAt: new Date(),
      cancellationReason: params.reason,
      // Abandon only unpaid/processing intents. Captured payments remain SUCCEEDED
      // until an explicit refund record/process is completed.
      paymentStatus: paymentStatusAfterCancellation(order.paymentStatus),
      statusHistory: (r) =>
        r.create({
          fromStatus: order.status,
          toStatus: "CANCELLED",
          note: params.reason,
          changedById: params.user.id,
        }),
    });
  });
  await releaseOrderReservation(order.id, "Customer cancelled order");
  await db.orm.public.Payment.where({ orderId: order.id })
    .where((p) => p.status.in(["PENDING", "PROCESSING"]))
    .updateAndCount({ status: "ABANDONED" });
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

  return {
    paymentWasCaptured:
      order.paymentStatus === "SUCCEEDED" || order.paymentStatus === "PARTIALLY_REFUNDED",
  };
}

export async function getOrderForUser(orderId: string, user: SessionUser) {
  const order = await db.orm.public.Order.where({ id: orderId })
    .include("items")
    .include("deliveryAddress")
    .include("statusHistory", (r) => r.orderBy((x) => x.createdAt.asc()))
    .include("payments", (r) => r.orderBy((x) => x.createdAt.desc()))
    .include("shipment")
    .include("refunds", (r) => r.orderBy((x) => x.createdAt.desc()))
    .include("shippingMethod")
    .include("coupon")
    .first();
  if (!order) throw notFound("Order not found.");
  if (order.userId !== user.id && !user.isStaff) throw forbidden("This is not your order.");
  return order;
}

export async function refreshOrderRating(productId: string) {
  const aggregate = await db.orm.public.ProductReview.where({
    productId,
    status: "APPROVED",
    deletedAt: null,
  }).aggregate((a) => ({ avg: a.avg("rating"), count: a.count() }));
  await db.orm.public.Product.where({ id: productId }).update({
    ratingAverage: roundMoney(aggregate.avg ?? 0).toString(),
    ratingCount: aggregate.count,
  });
}
