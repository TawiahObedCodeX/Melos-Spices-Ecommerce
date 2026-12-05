import { createHmac, timingSafeEqual } from "node:crypto";

export interface GuestCartItem {
  variantId: string;
  quantity: number;
}

const MAX_ITEMS = 50;
const MAX_QUANTITY = 99;

function base64url(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function fromBase64url(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

export function signCartPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function encodeGuestCart(items: GuestCartItem[], secret: string): string {
  const payload = base64url(JSON.stringify(items.slice(0, MAX_ITEMS)));
  return `${payload}.${signCartPayload(payload, secret)}`;
}

/** Returns an empty cart for missing, malformed or tampered values. Never throws. */
export function decodeGuestCart(value: string | undefined | null, secret: string): GuestCartItem[] {
  if (!value) return [];
  const [payload, signature] = value.split(".");
  if (!payload || !signature) return [];
  const expected = signCartPayload(payload, secret);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return [];

  try {
    const parsed: unknown = JSON.parse(fromBase64url(payload));
    if (!Array.isArray(parsed)) return [];
    const items: GuestCartItem[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== "object") continue;
      const variantId = (entry as { variantId?: unknown }).variantId;
      const quantity = (entry as { quantity?: unknown }).quantity;
      if (typeof variantId !== "string" || variantId.length > 40) continue;
      if (typeof quantity !== "number" || !Number.isInteger(quantity)) continue;
      items.push({
        variantId,
        quantity: Math.min(Math.max(quantity, 1), MAX_QUANTITY),
      });
      if (items.length >= MAX_ITEMS) break;
    }
    return items;
  } catch {
    return [];
  }
}

/** Merge duplicate lines and enforce limits. */
export function normaliseGuestItems(items: GuestCartItem[]): GuestCartItem[] {
  const map = new Map<string, number>();
  for (const item of items) {
    map.set(item.variantId, Math.min((map.get(item.variantId) ?? 0) + item.quantity, MAX_QUANTITY));
  }
  return [...map.entries()]
    .slice(0, MAX_ITEMS)
    .map(([variantId, quantity]) => ({ variantId, quantity }));
}
