"use client";

export interface ClientCartLine {
  variantId: string;
  quantity: number;
  name: string;
  variantName: string;
  unitPrice: string;
  lineTotal: string;
}

export interface ClientCart {
  items: ClientCartLine[];
  count: number;
  subtotal: string;
  hasIssues: boolean;
}

export async function mutateCart(input: {
  variantId: string;
  quantity: number;
  mode: "add" | "set" | "remove";
}): Promise<ClientCart> {
  const response = await fetch("/api/cart", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const payload = (await response.json().catch(() => null)) as
    | { cart?: ClientCart; error?: string }
    | null;
  if (!response.ok || !payload?.cart) {
    throw new Error(payload?.error ?? "Could not update your cart.");
  }
  window.dispatchEvent(new CustomEvent("melos:cart", { detail: payload.cart }));
  return payload.cart;
}

export async function clearServerCart(): Promise<void> {
  const response = await fetch("/api/cart", { method: "DELETE" });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error ?? "Could not clear your cart.");
  }
}
