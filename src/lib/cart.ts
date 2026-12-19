import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "@/lib/db";
import { env, isProduction } from "@/lib/env";
import { conflict, notFound } from "@/lib/errors";
import { decimal, roundMoney } from "@/lib/money";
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
  const existing = await db.orm.public.Cart.where({ userId }).select("id").first();
  if (existing) return existing.id;
  const created = await db.orm.public.Cart.create({ userId });
  return created.id;
}

async function loadGuestQuantities(): Promise<Map<string, number>> {
  const items = await readGuestItems();
  return new Map(items.map((item) => [item.variantId, item.quantity]));
}

async function loadDbQuantities(userId: string): Promise<Map<string, number>> {
  const cart = await db.orm.public.Cart.where({ userId })
    .include("items", (i) => i.select("variantId", "quantity"))
    .first();
  return new Map((cart?.items ?? []).map((item) => [item.variantId, item.quantity]));
}

function primaryImageUrl(
  images: { url: string; isPrimary: boolean; position: number }[],
): string | null {
  return (
    images
      .slice()
      .sort((a, b) => {
        if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
        return a.position - b.position;
      })[0]?.url ?? null
  );
}

async function resolveQuantities(quantities: Map<string, number>): Promise<ResolvedCart> {
  if (quantities.size === 0) return EMPTY_CART;

  const variants = await db.orm.public.ProductVariant.where((v) => v.id.in([...quantities.keys()]))
    .include("inventory")
    .include("product", (p) =>
      p
        .select("id", "slug", "name", "categoryId", "status", "deletedAt")
        .include("images", (img) => img.orderBy((x) => x.position.asc())),
    )
    .all();

  const lines: CartLine[] = [];
  let subtotal = roundMoney(0);
  let count = 0;
  let hasIssues = false;

  for (const variant of variants) {
    const requested = quantities.get(variant.id) ?? 0;
    if (requested <= 0) continue;
    const product = variant.product;
    if (!product) continue;

    const blocked =
      !variant.isActive ||
      product.status !== "ACTIVE" ||
      Boolean(product.deletedAt);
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

    if (blocked || quantity <= 0) {
      hasIssues = true;
      continue;
    }

    lines.push({
      variantId: variant.id,
      productId: product.id,
      categoryId: product.categoryId,
      slug: product.slug,
      name: product.name,
      variantName: variant.name,
      imageUrl: primaryImageUrl(product.images),
      unitPrice: variant.price.toString(),
      compareAtPrice: variant.compareAtPrice?.toString() ?? null,
      quantity,
      available,
      lineTotal: roundMoney(decimal(variant.price).times(quantity)).toString(),
      isShort,
    });

    subtotal = subtotal.plus(roundMoney(decimal(variant.price).times(quantity)));
    count += quantity;
  }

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

export async function getCartCount(user: SessionUser | null): Promise<number> {
  if (user) {
    const cart = await db.orm.public.Cart.where({ userId: user.id })
      .include("items", (i) => i.select("quantity"))
      .first();
    return (cart?.items ?? []).reduce((sum, item) => sum + item.quantity, 0);
  }
  const items = await readGuestItems();
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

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
  const variant = await db.orm.public.ProductVariant.where({ id: variantId })
    .include("inventory")
    .include("product", (p) => p.select("status", "deletedAt"))
    .first();
  const product = variant?.product;
  if (!variant || !product || !variant.isActive || product.status !== "ACTIVE" || product.deletedAt) {
    throw notFound("That product is no longer available.");
  }

  const available = Math.max(0, (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0));

  if (user) {
    const cartId = await ensureDbCart(user.id);
    const existing = await db.orm.public.CartItem.where({ cartId, variantId }).first();
    const next =
      mode === "remove" ? 0 : mode === "set" ? quantity : (existing?.quantity ?? 0) + quantity;

    if (next > available) {
      throw conflict(`Only ${available} unit${available === 1 ? "" : "s"} available right now.`);
    }
    if (next <= 0) {
      if (existing) await db.orm.public.CartItem.where({ id: existing.id }).delete();
    } else if (existing) {
      await db.orm.public.CartItem.where({ id: existing.id }).update({ quantity: next });
    } else {
      await db.orm.public.CartItem.create({ cartId, variantId, quantity: next });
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
    await db.orm.public.CartItem.where((ci) => ci.cart.some({ userId: user.id })).deleteAndCount();
    return;
  }
  await writeGuestItems([]);
}

/** Merge the signed guest cart into the user's persisted cart after login. */
export async function mergeGuestCart(userId: string): Promise<void> {
  const guest = await readGuestItems();
  if (guest.length === 0) return;

  const cartId = await ensureDbCart(userId);
  const variants = await db.orm.public.ProductVariant.where((v) =>
    v.id.in(guest.map((item) => item.variantId)),
  )
    .include("inventory")
    .all();
  const byId = new Map(variants.map((variant) => [variant.id, variant]));

  for (const item of guest) {
    const variant = byId.get(item.variantId);
    if (!variant || !variant.isActive) continue;
    const available = Math.max(0, (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0));
    if (available <= 0) continue;

    const existing = await db.orm.public.CartItem.where({ cartId, variantId: variant.id }).first();
    const next = Math.min((existing?.quantity ?? 0) + item.quantity, available, 99);
    if (existing) {
      await db.orm.public.CartItem.where({ id: existing.id }).update({ quantity: next });
    } else {
      await db.orm.public.CartItem.create({ cartId, variantId: variant.id, quantity: next });
    }
  }
  await writeGuestItems([]);
}

export async function cartQuantities(user: SessionUser | null) {
  return user ? loadDbQuantities(user.id) : loadGuestQuantities();
}
