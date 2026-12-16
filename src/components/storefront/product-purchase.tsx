"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Loader2, Minus, Plus, ShoppingCart, Truck } from "lucide-react";
import { toast } from "sonner";
import { formatMoney, cn } from "@/lib/utils";
import { mutateCart } from "@/lib/cart-client";

export interface PurchaseVariant {
  id: string;
  name: string;
  price: string;
  compareAtPrice: string | null;
  available: number;
  lowStock: boolean;
}

export function ProductPurchase({
  productId,
  productName,
  variants,
  initialVariantId,
  wishlisted,
  authenticated,
}: {
  productId: string;
  productName: string;
  variants: PurchaseVariant[];
  initialVariantId: string | null;
  wishlisted: boolean;
  authenticated: boolean;
}) {
  const router = useRouter();
  const [variantId, setVariantId] = useState(initialVariantId ?? variants[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [wishlistState, setWishlistState] = useState(wishlisted);
  const [wishlistLoading, setWishlistLoading] = useState(false);

  const selected = useMemo(
    () => variants.find((variant) => variant.id === variantId) ?? variants[0] ?? null,
    [variantId, variants],
  );

  const maxQuantity = Math.max(1, Math.min(selected?.available ?? 1, 99));

  async function add() {
    if (!selected) return;
    setAdding(true);
    try {
      await mutateCart({ variantId: selected.id, quantity, mode: "add" });
      toast.success(`${productName} (${selected.name}) added to your cart`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add to cart");
    } finally {
      setAdding(false);
    }
  }

  async function toggleWishlist() {
    if (!authenticated) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setWishlistLoading(true);
    try {
      const response = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, variantId: selected?.id }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { wishlisted?: boolean; error?: string }
        | null;
      if (!response.ok) throw new Error(payload?.error ?? "Could not update wishlist");
      setWishlistState(Boolean(payload?.wishlisted));
      toast.success(payload?.wishlisted ? "Saved to your wishlist" : "Removed from wishlist");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update wishlist");
    } finally {
      setWishlistLoading(false);
    }
  }

  if (!selected) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-5 text-sm text-muted-foreground">
        This product is temporarily unavailable.
      </div>
    );
  }

  const soldOut = selected.available <= 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline gap-3">
        <span className="font-display text-[40px] leading-none text-forest">{formatMoney(Number(selected.price))}</span>
        {selected.compareAtPrice && Number(selected.compareAtPrice) > Number(selected.price) ? (
          <span className="text-sm text-muted-foreground line-through">
            {formatMoney(Number(selected.compareAtPrice))}
          </span>
        ) : null}
        <span className="text-xs text-muted-foreground">incl. applicable taxes</span>
      </div>

      <fieldset>
        <legend className="mb-2 text-[13px] font-medium text-forest">Size / option</legend>
        <div className="flex flex-wrap gap-2">
          {variants.map((variant) => {
            const active = variant.id === selected.id;
            return (
              <button
                key={variant.id}
                type="button"
                onClick={() => {
                  setVariantId(variant.id);
                  setQuantity(1);
                }}
                disabled={variant.available <= 0}
                className={cn(
                  "rounded-full border px-4 py-2 text-[13px] font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-surface text-forest hover:border-primary/30 hover:text-primary",
                  variant.available <= 0 && "cursor-not-allowed text-muted-foreground/50 line-through",
                )}
                aria-pressed={active}
              >
                {variant.name}
              </button>
            );
          })}
        </div>
      </fieldset>

      <p className={cn("text-[13px]", soldOut ? "text-error" : selected.lowStock ? "text-primary" : "text-muted-foreground")}>
        {soldOut
          ? "Sold out — join the waitlist by contacting us."
          : selected.lowStock
            ? `Only ${selected.available} left in this size.`
            : `In stock — ${selected.available} available.`}
      </p>

      <div className="flex flex-wrap items-stretch gap-3">
        <div className="flex h-12 items-center rounded-full border border-border bg-surface">
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.max(1, value - 1))}
            disabled={quantity <= 1 || soldOut}
            className="flex h-full w-11 items-center justify-center rounded-l-full text-forest disabled:opacity-40"
            aria-label="Decrease quantity"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-8 text-center text-sm font-semibold tabular-nums text-forest" aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.min(maxQuantity, value + 1))}
            disabled={quantity >= maxQuantity || soldOut}
            className="flex h-full w-11 items-center justify-center rounded-r-full text-forest disabled:opacity-40"
            aria-label="Increase quantity"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={add}
          disabled={adding || soldOut}
          className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-white shadow-soft transition-colors hover:bg-primary-700 disabled:opacity-50"
        >
          {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
          {adding ? "Adding…" : soldOut ? "Sold out" : "Add to cart"}
        </button>

        <button
          type="button"
          onClick={toggleWishlist}
          disabled={wishlistLoading}
          className={cn(
            "flex h-12 w-12 items-center justify-center rounded-full border transition-colors",
            wishlistState
              ? "border-primary bg-primary/8 text-primary"
              : "border-border bg-surface text-forest hover:border-primary/30 hover:text-primary",
          )}
          aria-label={wishlistState ? "Remove from wishlist" : "Save to wishlist"}
          aria-pressed={wishlistState}
        >
          {wishlistLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Heart className={cn("h-5 w-5", wishlistState && "fill-primary")} />
          )}
        </button>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-border bg-sand/60 px-4 py-3.5 text-[12px] leading-relaxed text-muted-foreground">
        <Truck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          Free domestic standard delivery on orders over GHS 500. Same-day dispatch in Accra for orders
          placed before 11:00.
        </p>
      </div>
    </div>
  );
}
