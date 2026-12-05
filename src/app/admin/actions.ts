"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { audit } from "@/lib/auth/audit";
import { hashPassword } from "@/lib/auth/password";
import { transitionOrder } from "@/lib/orders";
import { AppError } from "@/lib/errors";
import { roundMoney } from "@/lib/money";
import {
  categorySchema,
  couponSchema,
  productSchema,
  settingsSchema,
  shippingMethodSchema,
  staffSchema,
} from "@/lib/validation/schemas";

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(formData: FormData, key: string): string | undefined {
  const value = text(formData, key);
  return value.length > 0 ? value : undefined;
}

function checkbox(formData: FormData, key: string): boolean {
  return formData.get(key) === "on" || formData.get(key) === "true";
}

function numberValue(formData: FormData, key: string, fallback: number): number {
  const value = Number(text(formData, key));
  return Number.isFinite(value) ? value : fallback;
}

function safeReturn(formData: FormData, fallback: string): string {
  const value = text(formData, "returnTo");
  return value.startsWith("/admin") ? value : fallback;
}

function fail(returnTo: string, error: unknown): never {
  const message =
    error instanceof AppError
      ? error.message
      : error instanceof Error
        ? error.message
        : "Something went wrong.";
  redirect(`${returnTo}${returnTo.includes("?") ? "&" : "?"}error=${encodeURIComponent(message)}`);
}

function ok(returnTo: string, message: string): never {
  redirect(`${returnTo}${returnTo.includes("?") ? "&" : "?"}saved=${encodeURIComponent(message)}`);
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

function parseJsonArray(value: FormDataEntryValue | null): string[] {
  if (typeof value !== "string" || value.trim().length === 0) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Orders, refunds, shipping
// ---------------------------------------------------------------------------

export async function updateOrderStatusAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.ORDERS_MANAGE);
  const returnTo = safeReturn(formData, "/admin/orders");
  const orderId = text(formData, "orderId");
  const status = text(formData, "status");
  const note = optionalText(formData, "note");

  try {
    const updated = await transitionOrder({
      orderId,
      toStatus: status,
      actor,
      note,
      cancellationReason: status === "CANCELLED" ? text(formData, "cancellationReason") || note : undefined,
    });
    await audit({
      actorId: actor.id,
      action: "admin.order_status_changed",
      entityType: "Order",
      entityId: orderId,
      metadata: { toStatus: status },
    });
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${orderId}`);
    revalidatePath(`/account/orders/${orderId}`);
    ok(`/admin/orders/${updated.id}`, "Order status updated.");
  } catch (error) {
    fail(returnTo, error);
  }
}

export async function createRefundAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.REFUNDS_MANAGE);
  const returnTo = safeReturn(formData, "/admin/orders");
  const orderId = text(formData, "orderId");
  const amount = roundMoney(numberValue(formData, "amount", 0));
  const reason = text(formData, "reason");

  try {
    if (!orderId) throw new AppError("Choose an order.", { status: 422 });
    if (Number(amount) <= 0) throw new AppError("Refund amount must be greater than zero.", { status: 422 });
    if (reason.length < 3) throw new AppError("Add a reason for the refund.", { status: 422 });

    const order = await db.order.findUnique({
      where: { id: orderId },
      include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    if (!order) throw new AppError("Order not found.", { status: 404 });
    if (Number(order.grandTotal) < Number(amount)) {
      throw new AppError("Refund cannot exceed the order total.", { status: 422 });
    }

    const existing = await db.refund.aggregate({
      where: { orderId, status: { in: ["REQUESTED", "APPROVED", "PROCESSING", "COMPLETED"] } },
      _sum: { amount: true },
    });
    const already = Number(existing._sum.amount ?? 0);
    if (already + Number(amount) > Number(order.grandTotal)) {
      throw new AppError("This refund would exceed the remaining refundable balance.", { status: 422 });
    }

    await db.$transaction(async (tx) => {
      await tx.refund.create({
        data: {
          orderId,
          paymentId: order.payments[0]?.id ?? null,
          amount,
          reason,
          requestedById: actor.id,
          status: "REQUESTED",
        },
      });
      if (order.status !== "REFUND_REQUESTED" && ["PAID", "DELIVERED"].includes(order.status)) {
        await tx.order.update({
          where: { id: orderId },
          data: {
            status: "REFUND_REQUESTED",
            statusHistory: {
              create: { fromStatus: order.status, toStatus: "REFUND_REQUESTED", note: reason, changedById: actor.id },
            },
          },
        });
      }
    });

    await audit({
      actorId: actor.id,
      action: "admin.refund_requested",
      entityType: "Order",
      entityId: orderId,
      metadata: { amount: amount.toString(), reason },
    });
    revalidatePath("/admin/orders");
    revalidatePath("/admin/refunds");
    revalidatePath(`/admin/orders/${orderId}`);
    ok(`/admin/orders/${orderId}`, "Refund request logged.");
  } catch (error) {
    fail(returnTo, error);
  }
}

export async function updateRefundStatusAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.REFUNDS_MANAGE);
  const returnTo = safeReturn(formData, "/admin/refunds");
  const refundId = text(formData, "refundId");
  const status = text(formData, "status");
  const adminNote = optionalText(formData, "adminNote");

  try {
    if (!["APPROVED", "REJECTED", "PROCESSING", "COMPLETED", "FAILED"].includes(status)) {
      throw new AppError("Choose a valid refund status.", { status: 422 });
    }
    const refund = await db.refund.update({
      where: { id: refundId },
      data: {
        status: status as never,
        adminNote,
        processedById: actor.id,
      },
    });
    if (status === "COMPLETED") {
      await db.order.update({
        where: { id: refund.orderId },
        data: { status: "REFUNDED", paymentStatus: "REFUNDED" },
      });
    }
    await audit({
      actorId: actor.id,
      action: "admin.refund_status_changed",
      entityType: "Refund",
      entityId: refundId,
      metadata: { status },
    });
    revalidatePath("/admin/refunds");
    revalidatePath("/admin/orders");
    ok(returnTo, "Refund updated.");
  } catch (error) {
    fail(returnTo, error);
  }
}

export async function assignShipmentAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.ORDERS_MANAGE);
  const orderId = text(formData, "orderId");
  const returnTo = safeReturn(formData, `/admin/orders/${orderId}`);
  const carrier = text(formData, "carrier") || "Melo's Express";
  const trackingNumber = optionalText(formData, "trackingNumber");
  const notes = optionalText(formData, "notes");

  try {
    await db.shipment.upsert({
      where: { orderId },
      update: { carrier, trackingNumber: trackingNumber ?? null, notes: notes ?? null, status: "ASSIGNED" },
      create: { orderId, carrier, trackingNumber: trackingNumber ?? null, notes: notes ?? null, status: "ASSIGNED" },
    });
    await audit({
      actorId: actor.id,
      action: "admin.shipment_updated",
      entityType: "Shipment",
      entityId: orderId,
      metadata: { carrier, trackingNumber },
    });
    revalidatePath(`/admin/orders/${orderId}`);
    ok(`/admin/orders/${orderId}`, "Shipment details saved.");
  } catch (error) {
    fail(returnTo, error);
  }
}

// ---------------------------------------------------------------------------
// Products, categories, inventory
// ---------------------------------------------------------------------------

export async function saveProductAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_MANAGE);
  const id = text(formData, "id");
  const returnTo = safeReturn(formData, id ? `/admin/products/${id}` : "/admin/products/new");

  try {
    const input = productSchema.parse({
      name: text(formData, "name"),
      slug: text(formData, "slug") || undefined,
      sku: text(formData, "sku"),
      description: text(formData, "description"),
      shortDescription: text(formData, "shortDescription"),
      categoryId: text(formData, "categoryId"),
      brand: text(formData, "brand") || "Melo's Spices",
      ingredients: text(formData, "ingredients"),
      countryOfOrigin: text(formData, "countryOfOrigin") || "Ghana",
      netWeight: text(formData, "netWeight"),
      basePrice: numberValue(formData, "basePrice", 0),
      compareAtPrice: text(formData, "compareAtPrice") ? numberValue(formData, "compareAtPrice", 0) : null,
      status: text(formData, "status") || "DRAFT",
      isFeatured: checkbox(formData, "isFeatured"),
      isBestSeller: checkbox(formData, "isBestSeller"),
      seoTitle: text(formData, "seoTitle"),
      seoDescription: text(formData, "seoDescription"),
      tags: parseJsonArray(formData.get("tags")),
      images: parseJsonArray(formData.get("images")).map((url) => ({ url, alt: text(formData, "name") })),
      variants: [
        {
          name: text(formData, "variantName") || "Default",
          sku: text(formData, "variantSku") || `${text(formData, "sku")}-DEFAULT`,
          price: numberValue(formData, "variantPrice", numberValue(formData, "basePrice", 0)),
          compareAtPrice: text(formData, "compareAtPrice")
            ? numberValue(formData, "compareAtPrice", 0)
            : null,
          isDefault: true,
          isActive: true,
          quantity: numberValue(formData, "quantity", 0),
          lowStockThreshold: numberValue(formData, "lowStockThreshold", 10),
          batchNumber: text(formData, "batchNumber"),
        },
      ],
    });

    const slug = input.slug || slugify(input.name);
    const tags = Array.from(new Set(input.tags));

    const product = await db.$transaction(async (tx) => {
      const data = {
        name: input.name,
        slug,
        sku: input.sku,
        description: input.description,
        shortDescription: input.shortDescription || null,
        categoryId: input.categoryId,
        brand: input.brand,
        ingredients: input.ingredients || null,
        countryOfOrigin: input.countryOfOrigin,
        netWeight: input.netWeight || null,
        basePrice: roundMoney(input.basePrice),
        compareAtPrice: input.compareAtPrice ? roundMoney(input.compareAtPrice) : null,
        status: input.status,
        isFeatured: input.isFeatured ?? false,
        isBestSeller: input.isBestSeller ?? false,
        seoTitle: input.seoTitle || null,
        seoDescription: input.seoDescription || null,
        tags: {
          set: [],
          connectOrCreate: tags.map((name) => ({
            where: { name },
            create: { name, slug: slugify(name) },
          })),
        },
      };

      let record;
      if (id) {
        record = await tx.product.update({ where: { id }, data });
        await tx.productImage.deleteMany({ where: { productId: id } });
        await tx.productVariant.deleteMany({ where: { productId: id, sku: { not: input.variants[0]?.sku ?? "" } } });
      } else {
        record = await tx.product.create({ data });
      }

      if (input.images.length > 0) {
        await tx.productImage.createMany({
          data: input.images.map((image, index) => ({
            productId: record.id,
            url: image.url,
            alt: image.alt || record.name,
            isPrimary: index === 0,
            position: index,
          })),
        });
      }

      for (const variant of input.variants) {
        const existing = await tx.productVariant.findUnique({ where: { sku: variant.sku } });
        const saved = existing
          ? await tx.productVariant.update({
              where: { id: existing.id },
              data: {
                productId: record.id,
                name: variant.name,
                price: roundMoney(variant.price),
                compareAtPrice: variant.compareAtPrice ? roundMoney(variant.compareAtPrice) : null,
                weightGrams: variant.weightGrams ?? null,
                isDefault: variant.isDefault ?? true,
                isActive: variant.isActive ?? true,
              },
            })
          : await tx.productVariant.create({
              data: {
                productId: record.id,
                name: variant.name,
                sku: variant.sku,
                price: roundMoney(variant.price),
                compareAtPrice: variant.compareAtPrice ? roundMoney(variant.compareAtPrice) : null,
                weightGrams: variant.weightGrams ?? null,
                isDefault: variant.isDefault ?? true,
                isActive: variant.isActive ?? true,
              },
            });

        await tx.inventory.upsert({
          where: { variantId: saved.id },
          update: {
            quantity: variant.quantity,
            lowStockThreshold: variant.lowStockThreshold,
            batchNumber: variant.batchNumber || null,
          },
          create: {
            variantId: saved.id,
            quantity: variant.quantity,
            lowStockThreshold: variant.lowStockThreshold,
            batchNumber: variant.batchNumber || null,
          },
        });
      }

      return record;
    });

    await audit({
      actorId: actor.id,
      action: id ? "admin.product_updated" : "admin.product_created",
      entityType: "Product",
      entityId: product.id,
      metadata: { name: product.name, status: product.status },
    });
    revalidatePath("/admin/products");
    revalidatePath("/shop");
    revalidatePath(`/product/${product.slug}`);
    ok(`/admin/products/${product.id}`, id ? "Product saved." : "Product created.");
  } catch (error) {
    fail(returnTo, error);
  }
}

export async function toggleProductStatusAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_MANAGE);
  const id = text(formData, "id");
  const status = text(formData, "status");
  const returnTo = safeReturn(formData, "/admin/products");

  try {
    if (!["DRAFT", "ACTIVE", "ARCHIVED"].includes(status)) {
      throw new AppError("Invalid product status.", { status: 422 });
    }
    const product = await db.product.update({
      where: { id },
      data: { status: status as never },
    });
    await audit({
      actorId: actor.id,
      action: "admin.product_status_changed",
      entityType: "Product",
      entityId: id,
      metadata: { status },
    });
    revalidatePath("/admin/products");
    revalidatePath("/shop");
    revalidatePath(`/product/${product.slug}`);
    ok(returnTo, `Product ${status.toLowerCase()}.`);
  } catch (error) {
    fail(returnTo, error);
  }
}

export async function adjustInventoryAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.INVENTORY_MANAGE);
  const variantId = text(formData, "variantId");
  const returnTo = safeReturn(formData, "/admin/inventory");
  const mode = text(formData, "mode") || "RESTOCK";
  const quantity = Math.trunc(numberValue(formData, "quantity", 0));
  const note = text(formData, "note");
  const batchNumber = optionalText(formData, "batchNumber");
  const expiresAt = optionalText(formData, "expiresAt");

  try {
    if (!variantId) throw new AppError("Choose a variant.", { status: 422 });
    if (quantity === 0) throw new AppError("Quantity cannot be zero.", { status: 422 });
    if (Math.abs(quantity) > 100_000) throw new AppError("Quantity is too large.", { status: 422 });
    if (note.length < 2) throw new AppError("Add a note for the stock movement.", { status: 422 });

    await db.$transaction(async (tx) => {
      const inventory = await tx.inventory.upsert({
        where: { variantId },
        update: {
          quantity: { increment: quantity },
          ...(batchNumber ? { batchNumber } : {}),
          ...(expiresAt ? { expiresAt: new Date(expiresAt) } : {}),
        },
        create: {
          variantId,
          quantity,
          batchNumber: batchNumber ?? null,
          expiresAt: expiresAt ? new Date(expiresAt) : null,
        },
      });
      if (inventory.quantity < 0) {
        throw new AppError("This adjustment would make stock negative.", { status: 422 });
      }
      await tx.inventoryTransaction.create({
        data: {
          inventoryId: inventory.id,
          type: mode as never,
          quantity,
          note,
          createdById: actor.id,
        },
      });
    });

    await audit({
      actorId: actor.id,
      action: "admin.inventory_adjusted",
      entityType: "ProductVariant",
      entityId: variantId,
      metadata: { mode, quantity, note },
    });
    revalidatePath("/admin/inventory");
    ok(returnTo, "Stock adjusted.");
  } catch (error) {
    fail(returnTo, error);
  }
}

export async function saveCategoryAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.CATEGORIES_MANAGE);
  const id = text(formData, "id");
  const returnTo = safeReturn(formData, "/admin/categories");

  try {
    const input = categorySchema.parse({
      name: text(formData, "name"),
      slug: text(formData, "slug") || undefined,
      description: text(formData, "description"),
      imageUrl: text(formData, "imageUrl"),
      position: numberValue(formData, "position", 0),
      isActive: checkbox(formData, "isActive"),
    });

    const data = {
      name: input.name,
      slug: input.slug || slugify(input.name),
      description: input.description || null,
      imageUrl: input.imageUrl || null,
      position: input.position,
      isActive: input.isActive ?? true,
    };

    const category = id
      ? await db.productCategory.update({ where: { id }, data })
      : await db.productCategory.create({ data });

    await audit({
      actorId: actor.id,
      action: id ? "admin.category_updated" : "admin.category_created",
      entityType: "ProductCategory",
      entityId: category.id,
    });
    revalidatePath("/admin/categories");
    revalidatePath("/categories");
    ok(returnTo, "Category saved.");
  } catch (error) {
    fail(returnTo, error);
  }
}

// ---------------------------------------------------------------------------
// Promotions
// ---------------------------------------------------------------------------

export async function saveCouponAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.PROMOTIONS_MANAGE);
  const id = text(formData, "id");
  const returnTo = safeReturn(formData, "/admin/promotions");

  try {
    const input = couponSchema.parse({
      code: text(formData, "code"),
      description: text(formData, "description"),
      type: text(formData, "type"),
      value: numberValue(formData, "value", 0),
      scope: text(formData, "scope") || "ORDER",
      minOrderAmount: text(formData, "minOrderAmount") ? numberValue(formData, "minOrderAmount", 0) : null,
      maxDiscountAmount: text(formData, "maxDiscountAmount")
        ? numberValue(formData, "maxDiscountAmount", 0)
        : null,
      startsAt: text(formData, "startsAt") || new Date().toISOString(),
      endsAt: text(formData, "endsAt"),
      usageLimit: text(formData, "usageLimit") ? numberValue(formData, "usageLimit", 1) : null,
      perUserLimit: numberValue(formData, "perUserLimit", 1),
      isActive: checkbox(formData, "isActive"),
      appliesToProductId: text(formData, "appliesToProductId"),
      appliesToCategoryId: text(formData, "appliesToCategoryId"),
    });

    const data = {
      code: input.code,
      description: input.description || null,
      type: input.type,
      value: roundMoney(input.value),
      scope: input.scope,
      minOrderAmount: input.minOrderAmount ? roundMoney(input.minOrderAmount) : null,
      maxDiscountAmount: input.maxDiscountAmount ? roundMoney(input.maxDiscountAmount) : null,
      startsAt: new Date(input.startsAt),
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      usageLimit: input.usageLimit ?? null,
      perUserLimit: input.perUserLimit,
      isActive: input.isActive ?? true,
      appliesToProductId: input.appliesToProductId || null,
      appliesToCategoryId: input.appliesToCategoryId || null,
    };

    const coupon = id
      ? await db.coupon.update({ where: { id }, data })
      : await db.coupon.create({ data });

    await audit({
      actorId: actor.id,
      action: id ? "admin.coupon_updated" : "admin.coupon_created",
      entityType: "Coupon",
      entityId: coupon.id,
      metadata: { code: coupon.code },
    });
    revalidatePath("/admin/promotions");
    ok(returnTo, "Coupon saved.");
  } catch (error) {
    fail(returnTo, error);
  }
}

export async function toggleCouponAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.PROMOTIONS_MANAGE);
  const id = text(formData, "id");
  const isActive = checkbox(formData, "isActive");
  const returnTo = safeReturn(formData, "/admin/promotions");

  try {
    await db.coupon.update({ where: { id }, data: { isActive } });
    await audit({
      actorId: actor.id,
      action: "admin.coupon_toggled",
      entityType: "Coupon",
      entityId: id,
      metadata: { isActive },
    });
    revalidatePath("/admin/promotions");
    ok(returnTo, isActive ? "Coupon activated." : "Coupon paused.");
  } catch (error) {
    fail(returnTo, error);
  }
}

// ---------------------------------------------------------------------------
// Reviews, support, settings, shipping, staff
// ---------------------------------------------------------------------------

export async function moderateReviewAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.REVIEWS_MODERATE);
  const id = text(formData, "id");
  const status = text(formData, "status");
  const note = optionalText(formData, "moderationNote");
  const returnTo = safeReturn(formData, "/admin/reviews");

  try {
    if (!["APPROVED", "REJECTED", "PENDING"].includes(status)) {
      throw new AppError("Invalid review status.", { status: 422 });
    }
    const review = await db.productReview.update({
      where: { id },
      data: { status: status as never, moderationNote: note ?? null },
    });
    const aggregate = await db.productReview.aggregate({
      where: { productId: review.productId, status: "APPROVED", deletedAt: null },
      _avg: { rating: true },
      _count: { _all: true },
    });
    await db.product.update({
      where: { id: review.productId },
      data: {
        ratingAverage: roundMoney(aggregate._avg.rating ?? 0),
        ratingCount: aggregate._count._all,
      },
    });
    await audit({
      actorId: actor.id,
      action: "admin.review_moderated",
      entityType: "ProductReview",
      entityId: id,
      metadata: { status },
    });
    revalidatePath("/admin/reviews");
    revalidatePath("/shop");
    ok(returnTo, "Review moderated.");
  } catch (error) {
    fail(returnTo, error);
  }
}

export async function replySupportAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.SUPPORT_MANAGE);
  const conversationId = text(formData, "conversationId");
  const body = text(formData, "body");
  const status = text(formData, "status") || "OPEN";
  const isInternal = checkbox(formData, "isInternal");
  const returnTo = safeReturn(formData, `/admin/support/${conversationId}`);

  try {
    if (!conversationId) throw new AppError("Choose a conversation.", { status: 422 });
    if (!isInternal && body.length < 1) throw new AppError("Write a reply first.", { status: 422 });

    await db.$transaction(async (tx) => {
      if (body.length > 0) {
        await tx.supportMessage.create({
          data: {
            conversationId,
            senderId: actor.id,
            author: "STAFF",
            body,
            isInternal,
          },
        });
      }
      await tx.supportConversation.update({
        where: { id: conversationId },
        data: { status: status as never, lastMessageAt: new Date(), assignedToId: actor.id },
      });
    });
    await audit({
      actorId: actor.id,
      action: "admin.support_replied",
      entityType: "SupportConversation",
      entityId: conversationId,
      metadata: { status, isInternal },
    });
    revalidatePath("/admin/support");
    revalidatePath(`/admin/support/${conversationId}`);
    revalidatePath("/account/support");
    ok(`/admin/support/${conversationId}`, "Reply saved.");
  } catch (error) {
    fail(returnTo, error);
  }
}

export async function saveSettingsAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.SETTINGS_MANAGE);
  const returnTo = safeReturn(formData, "/admin/settings");

  try {
    const input = settingsSchema.parse({
      storeName: text(formData, "storeName"),
      supportEmail: text(formData, "supportEmail"),
      supportPhone: text(formData, "supportPhone"),
      freeShippingThreshold: text(formData, "freeShippingThreshold")
        ? numberValue(formData, "freeShippingThreshold", 0)
        : null,
      codEnabled: checkbox(formData, "codEnabled"),
      paystackEnabled: checkbox(formData, "paystackEnabled"),
      aiEnabled: checkbox(formData, "aiEnabled"),
      announcement: text(formData, "announcement"),
      address: text(formData, "address"),
    });

    await db.storeSettings.upsert({
      where: { id: "default" },
      update: {
        storeName: input.storeName,
        supportEmail: input.supportEmail,
        supportPhone: input.supportPhone,
        freeShippingThreshold: input.freeShippingThreshold
          ? roundMoney(input.freeShippingThreshold)
          : null,
        codEnabled: input.codEnabled ?? false,
        paystackEnabled: input.paystackEnabled ?? true,
        aiEnabled: input.aiEnabled ?? true,
        announcement: input.announcement || null,
        address: input.address || null,
      },
      create: {
        id: "default",
        storeName: input.storeName,
        supportEmail: input.supportEmail,
        supportPhone: input.supportPhone,
        freeShippingThreshold: input.freeShippingThreshold
          ? roundMoney(input.freeShippingThreshold)
          : null,
        codEnabled: input.codEnabled ?? false,
        paystackEnabled: input.paystackEnabled ?? true,
        aiEnabled: input.aiEnabled ?? true,
        announcement: input.announcement || null,
        address: input.address || null,
      },
    });

    await audit({
      actorId: actor.id,
      action: "admin.settings_updated",
      entityType: "StoreSettings",
      entityId: "default",
    });
    revalidatePath("/", "layout");
    ok(returnTo, "Store settings saved.");
  } catch (error) {
    fail(returnTo, error);
  }
}

export async function saveShippingMethodAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.SHIPPING_MANAGE);
  const id = text(formData, "id");
  const returnTo = safeReturn(formData, "/admin/shipping");

  try {
    const input = shippingMethodSchema.parse({
      name: text(formData, "name"),
      code: text(formData, "code"),
      description: text(formData, "description"),
      zoneId: text(formData, "zoneId"),
      price: numberValue(formData, "price", 0),
      minDays: numberValue(formData, "minDays", 0),
      maxDays: numberValue(formData, "maxDays", 0),
      isActive: checkbox(formData, "isActive"),
      isPickup: checkbox(formData, "isPickup"),
    });

    const data = {
      name: input.name,
      code: input.code,
      description: input.description || null,
      zoneId: input.zoneId,
      price: roundMoney(input.price),
      minDays: input.minDays,
      maxDays: input.maxDays,
      isActive: input.isActive ?? true,
      isPickup: input.isPickup ?? false,
    };

    const method = id
      ? await db.shippingMethod.update({ where: { id }, data })
      : await db.shippingMethod.create({ data });

    await audit({
      actorId: actor.id,
      action: id ? "admin.shipping_method_updated" : "admin.shipping_method_created",
      entityType: "ShippingMethod",
      entityId: method.id,
    });
    revalidatePath("/admin/shipping");
    revalidatePath("/api/shipping");
    ok(returnTo, "Shipping method saved.");
  } catch (error) {
    fail(returnTo, error);
  }
}

export async function toggleShippingMethodAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.SHIPPING_MANAGE);
  const id = text(formData, "id");
  const isActive = checkbox(formData, "isActive");
  const returnTo = safeReturn(formData, "/admin/shipping");

  try {
    await db.shippingMethod.update({ where: { id }, data: { isActive } });
    await audit({
      actorId: actor.id,
      action: "admin.shipping_method_toggled",
      entityType: "ShippingMethod",
      entityId: id,
      metadata: { isActive },
    });
    revalidatePath("/admin/shipping");
    ok(returnTo, isActive ? "Shipping method activated." : "Shipping method paused.");
  } catch (error) {
    fail(returnTo, error);
  }
}

export async function createStaffAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.STAFF_MANAGE);
  const returnTo = safeReturn(formData, "/admin/staff");

  try {
    const input = staffSchema.parse({
      name: text(formData, "name"),
      email: text(formData, "email"),
      password: text(formData, "password"),
      role: text(formData, "role"),
    });

    const role = await db.role.findUnique({ where: { name: input.role as never } });
    if (!role) throw new AppError("That role does not exist.", { status: 422 });

    const existing = await db.user.findUnique({ where: { email: input.email } });
    if (existing) throw new AppError("A user with that email already exists.", { status: 409 });

    const user = await db.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash: await hashPassword(input.password),
        roleId: role.id,
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
      },
    });

    await audit({
      actorId: actor.id,
      action: "admin.staff_created",
      entityType: "User",
      entityId: user.id,
      metadata: { email: user.email, role: input.role },
    });
    revalidatePath("/admin/staff");
    ok(returnTo, "Staff account created.");
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      fail(returnTo, new AppError("A user or role with that value already exists.", { status: 409 }));
    }
    fail(returnTo, error);
  }
}

export async function updateStaffRoleAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.STAFF_MANAGE);
  const userId = text(formData, "userId");
  const roleName = text(formData, "role");
  const status = text(formData, "status");
  const returnTo = safeReturn(formData, "/admin/staff");

  try {
    const role = await db.role.findUnique({ where: { name: roleName as never } });
    if (!role) throw new AppError("That role does not exist.", { status: 422 });
    if (userId === actor.id && roleName === "CUSTOMER") {
      throw new AppError("You cannot remove your own staff access.", { status: 422 });
    }

    await db.user.update({
      where: { id: userId },
      data: {
        roleId: role.id,
        ...(status && ["ACTIVE", "SUSPENDED"].includes(status) ? { status: status as never } : {}),
      },
    });
    await audit({
      actorId: actor.id,
      action: "admin.staff_role_changed",
      entityType: "User",
      entityId: userId,
      metadata: { role: roleName, status },
    });
    revalidatePath("/admin/staff");
    ok(returnTo, "Staff account updated.");
  } catch (error) {
    fail(returnTo, error);
  }
}
