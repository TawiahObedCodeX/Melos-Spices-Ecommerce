import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "@/lib/db";
import { env, isProduction } from "@/lib/env";
import { conflict, notFound } from "@/lib/errors";
import { roundMoney } from "@/lib/money";
import {
  decodeGuestCart,
  encodeGuestCart,
  normaliseGuestItems,
  type GuestCartItem,
} from "@/lib/cart-cookie-core";
import type { SessionUser } from "@/lib/auth/session";

const GUEST_CART_COOKIE = "melos_cart";
const CART_TTL_DAYS = 30;

export interface CartLine {
  variantId: string;
  productId: string;
  categoryId: string;
  slug: string;
  name: string;
  variantName: string;
  imageUrl: string | null;
  unitPrice: string;
  compareAtPrice: string | null;
  quantity: number;
  available: number;
  lineTotal: string;
  isShort: boolean;
}

export interface ResolvedCart {
  items: CartLine[];
  count: number;
  subtotal: string;
  hasIssues: boolean;
}

const EMPTY_CART: ResolvedCart = { items: [], count: 0, subtotal: "0.00", hasIssues: false };

function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

async function readGuestItems(): Promise<GuestCartItem[]> {
  const store = await cookies();
  return decodeGuestCart(store.get(GUEST_CART_COOKIE)?.value, env.AUTH_SECRET);
}

async function writeGuestItems(items: GuestCartItem[]): Promise<void> {
  const store = await cookies();
  if (items.length === 0) {
    store.set(GUEST_CART_COOKIE, "", { ...cookieOptions(0), maxAge: 0 });
    return;
  }
  store.set(
    GUEST_CART_COOKIE,
    encodeGuestCart(normaliseGuestItems(items), env.AUTH_SECRET),
    cookieOptions(CART_TTL_DAYS * 24 * 60 * 60),
  );
}

async function ensureDbCart(userId: string): Promise<string> {
  const existing = await db.cart.findUnique({ where: { userId }, select: { id: true } });
  if (existing) return existing.id;
  const created = await db.cart.create({ data: { userId }, select: { id: true } });
  return created.id;
}

async function loadGuestQuantities(): Promise<Map<string, number>> {
  const items = await readGuestItems();
  return new Map(items.map((item) => [item.variantId, item.quantity]));
}

async function loadDbQuantities(userId: string): Promise<Map<string, number>> {
  const cart = await db.cart.findUnique({
    where: { userId },
    select: { items: { select: { variantId: true, quantity: true } } },
  });
  return new Map((cart?.items ?? []).map((item) => [item.variantId, item.quantity]));
}

async function resolveQuantities(quantities: Map<string, number>): Promise<ResolvedCart> {
  if (quantities.size === 0) return EMPTY_CART;

  const variants = await db.productVariant.findMany({
    where: { id: { in: [...quantities.keys()] } },
    include: {
      inventory: true,
      product: {
        select: {
          id: true,
          slug: true,
          name: true,
          categoryId: true,
          status: true,
          deletedAt: true,
          images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }], take: 1 },
        },
      },
    },
  });

  const lines: CartLine[] = [];
  let subtotal = roundMoney(0);
  let count = 0;
  let hasIssues = false;

  for (const variant of variants) {
    const requested = quantities.get(variant.id) ?? 0;
    if (requested <= 0) continue;

    const blocked =
      !variant.isActive ||
      variant.product.status !== "ACTIVE" ||
      Boolean(variant.product.deletedAt);
    const available = blocked
      ? 0
      : Math.max(0, (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0));
    const quantity = Math.min(requested, available);
    const isShort = quantity < requested;

    if (blocked || quantity === 0) {
      hasIssues = true;
    } else if (isShort) {
      hasIssues = true;
    }

    lines.push({
      variantId: variant.id,
      productId: variant.product.id,
      categoryId: variant.product.categoryId,
      slug: variant.product.slug,
      name: variant.product.name,
      variantName: variant.name,
      imageUrl: variant.product.images[0]?.url ?? null,
      unitPrice: variant.price.toString(),
      compareAtPrice: variant.compareAtPrice?.toString() ?? null,
      quantity,
      available,
      lineTotal: roundMoney(variant.price.times(quantity)).toString(),
      isShort,
    });

    if (!blocked) {
      subtotal = subtotal.plus(roundMoney(variant.price.times(quantity)));
      count += quantity;
    }
  }

  const activeLines = lines.filter((line) => line.quantity > 0);
  if (activeLines.length !== lines.length) hasIssues = true;

  return {
    items: lines,
    count,
    subtotal: roundMoney(subtotal).toString(),
    hasIssues,
  };
}

export const getCart = cache(async (user: SessionUser | null): Promise<ResolvedCart> => {
  const quantities = user ? await loadDbQuantities(user.id) : await loadGuestQuantities();
  return resolveQuantities(quantities);
});

export const getCartSummary = cache(async (): Promise<{ count: number; subtotal: string }> => {
  const { getCurrentUser } = await import("@/lib/auth/session");
  const user = await getCurrentUser();
  const cart = await getCart(user);
  return { count: cart.count, subtotal: cart.subtotal };
});

export async function addToCart(
  user: SessionUser | null,
  variantId: string,
  quantity: number,
  mode: "add" | "set" | "remove" = "add",
): Promise<ResolvedCart> {
  const variant = await db.productVariant.findUnique({
    where: { id: variantId },
    include: { inventory: true, product: { select: { status: true, deletedAt: true } } },
  });
  if (!variant || !variant.isActive || variant.product.status !== "ACTIVE" || variant.product.deletedAt) {
    throw notFound("That product is no longer available.");
  }

  const available = Math.max(0, (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0));

  if (user) {
    const cartId = await ensureDbCart(user.id);
    const existing = await db.cartItem.findUnique({
      where: { cartId_variantId: { cartId, variantId } },
    });
    const next =
      mode === "remove" ? 0 : mode === "set" ? quantity : (existing?.quantity ?? 0) + quantity;

    if (next > available) {
      throw conflict(`Only ${available} unit${available === 1 ? "" : "s"} available right now.`);
    }
    if (next <= 0) {
      if (existing) await db.cartItem.delete({ where: { id: existing.id } });
    } else if (existing) {
      await db.cartItem.update({ where: { id: existing.id }, data: { quantity: next } });
    } else {
      await db.cartItem.create({ data: { cartId, variantId, quantity: next } });
    }
    return resolveQuantities(await loadDbQuantities(user.id));
  }

  const items = await readGuestItems();
  const existing = items.find((item) => item.variantId === variantId);
  const current = existing?.quantity ?? 0;
  const next = mode === "remove" ? 0 : mode === "set" ? quantity : current + quantity;
  if (next > available) {
    throw conflict(`Only ${available} unit${available === 1 ? "" : "s"} available right now.`);
  }

  const filtered = items.filter((item) => item.variantId !== variantId);
  if (next > 0) filtered.push({ variantId, quantity: next });
  await writeGuestItems(filtered);
  return resolveQuantities(await loadGuestQuantities());
}

export async function clearCart(user: SessionUser | null): Promise<void> {
  if (user) {
    await db.cartItem.deleteMany({ where: { cart: { userId: user.id } } });
    return;
  }
  await writeGuestItems([]);
}

/** Merge the signed guest cart into the user's persisted cart after login. */
export async function mergeGuestCart(userId: string): Promise<void> {
  const guest = await readGuestItems();
  if (guest.length === 0) return;

  const cartId = await ensureDbCart(userId);
  const variants = await db.productVariant.findMany({
    where: { id: { in: guest.map((item) => item.variantId) } },
    include: { inventory: true },
  });
  const byId = new Map(variants.map((variant) => [variant.id, variant]));

  for (const item of guest) {
    const variant = byId.get(item.variantId);
    if (!variant || !variant.isActive) continue;
    const available = Math.max(0, (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0));
    if (available <= 0) continue;

    const existing = await db.cartItem.findUnique({
      where: { cartId_variantId: { cartId, variantId: variant.id } },
    });
    const next = Math.min((existing?.quantity ?? 0) + item.quantity, available, 99);
    if (existing) {
      await db.cartItem.update({ where: { id: existing.id }, data: { quantity: next } });
    } else {
      await db.cartItem.create({ data: { cartId, variantId: variant.id, quantity: next } });
    }
  }
  await writeGuestItems([]);
}

export async function cartQuantities(user: SessionUser | null) {
  return user ? loadDbQuantities(user.id) : loadGuestQuantities();
}
