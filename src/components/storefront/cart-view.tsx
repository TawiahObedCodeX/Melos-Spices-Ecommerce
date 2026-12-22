"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Loader2, Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { mutateCart } from "@/lib/cart-client";
import { formatMoney, cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/card";

interface CartLineView {
  variantId: string;
  productId: string;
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

interface CartViewData {
  items: CartLineView[];
  count: number;
  subtotal: string;
  hasIssues: boolean;
}

export function CartView({
  initialCart,
  authenticated,
  freeShippingThreshold,
}: {
  initialCart: CartViewData;
  authenticated: boolean;
  freeShippingThreshold: number | null;
}) {
  const router = useRouter();
  const [cart, setCart] = useState(initialCart);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function change(variantId: string, quantity: number, mode: "set" | "remove") {
    setBusyId(variantId);
    try {
      const next = await mutateCart({ variantId, quantity, mode });
      setCart(next as CartViewData);
      router.refresh();
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Could not update your cart";
      if (msg === "Please check the highlighted fields.") {
        toast.error("Could not update your cart. Please try again.");
      } else {
        toast.error(msg);
      }
    } finally {
      setBusyId(null);
    }
  }

  if (cart.items.length === 0) {
    return (
      <EmptyState
        title="Your cart is empty"
        description="Start with a jar of something that still smells alive."
        icon={<Image src="/images/melos/ginger-garlic-mix.png" alt="" width={96} height={96} className="h-24 w-24 rounded-2xl object-cover" />}
        action={
          <Link href="/shop" className="rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary-700">
            Shop the collection
          </Link>
        }
      />
    );
  }

  const remaining =
    freeShippingThreshold && Number(cart.subtotal) < freeShippingThreshold
      ? freeShippingThreshold - Number(cart.subtotal)
      : 0;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
      <div>
        {cart.hasIssues ? (
          <div className="mb-4 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-[13px] text-forest">
            Some quantities changed because stock moved. Please review your cart before checkout.
          </div>
        ) : null}

        <ul className="divide-y divide-border rounded-[1.5rem] border border-border bg-surface shadow-soft">
          {cart.items.map((line) => {
            const busy = busyId === line.variantId;
            return (
              <li key={line.variantId} className="flex gap-4 p-4 sm:p-5">
                <Link
                  href={`/product/${line.slug}`}
                  className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl border border-border bg-sand sm:h-28 sm:w-24"
                >
                  {line.imageUrl ? (
                    <Image src={line.imageUrl} alt={line.name} fill sizes="96px" className="object-cover" />
                  ) : null}
                </Link>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/product/${line.slug}`}
                        className="font-display text-[20px] leading-snug text-forest hover:text-primary"
                      >
                        {line.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted-foreground">{line.variantName}</p>
                      <p className="mt-1 text-[13px] font-medium text-forest">
                        {formatMoney(Number(line.unitPrice))}{" "}
                        <span className="font-normal text-muted-foreground">each</span>
                      </p>
                      {line.isShort ? (
                        <p className="mt-1 text-[11px] text-warning">Quantity adjusted to available stock.</p>
                      ) : null}
                    </div>
                    <p className="shrink-0 text-[15px] font-semibold text-forest">
                      {formatMoney(Number(line.lineTotal))}
                    </p>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
                    <div className="flex h-9 items-center rounded-full border border-border bg-background">
                      <button
                        type="button"
                        onClick={() => change(line.variantId, line.quantity - 1, line.quantity <= 1 ? "remove" : "set")}
                        disabled={busy}
                        className="flex h-full w-9 items-center justify-center rounded-l-full text-forest disabled:opacity-40"
                        aria-label={`Decrease ${line.name} quantity`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center text-[13px] font-semibold tabular-nums">
                        {busy ? <Loader2 className="mx-auto h-3.5 w-3.5 animate-spin" /> : line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => change(line.variantId, line.quantity + 1, "set")}
                        disabled={busy || line.quantity >= line.available}
                        className="flex h-full w-9 items-center justify-center rounded-r-full text-forest disabled:opacity-40"
                        aria-label={`Increase ${line.name} quantity`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => change(line.variantId, 0, "remove")}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <Link href="/shop" className="mt-4 inline-flex text-sm font-semibold text-primary hover:underline">
          Continue shopping
        </Link>
      </div>

      <aside className="h-fit rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft lg:sticky lg:top-28">
        <h2 className="font-display text-[30px] text-forest">Order summary</h2>

        {freeShippingThreshold ? (
          <div className="mt-4 rounded-xl bg-sand px-4 py-3 text-[12px] leading-relaxed text-muted-foreground">
            {remaining > 0 ? (
              <>
                Add <strong className="text-forest">{formatMoney(remaining)}</strong> more for free domestic
                standard delivery.
              </>
            ) : (
              <span className="font-medium text-forest">
                You qualify for free domestic standard delivery.
              </span>
            )}
          </div>
        ) : null}

        <dl className="mt-5 space-y-2.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal ({cart.count} item{cart.count === 1 ? "" : "s"})</dt>
            <dd className="font-medium text-forest">{formatMoney(Number(cart.subtotal))}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Delivery</dt>
            <dd className="text-muted-foreground">Calculated at checkout</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Tax</dt>
            <dd className="text-muted-foreground">Calculated at checkout</dd>
          </div>
          <div className="flex justify-between border-t border-border pt-4 text-base">
            <dt className="font-semibold text-forest">Total</dt>
            <dd className="font-semibold text-forest">{formatMoney(Number(cart.subtotal))} + delivery</dd>
          </div>
        </dl>

        <Link
          href="/checkout"
          className={cn(
            "mt-5 flex h-12 w-full items-center justify-center rounded-full bg-primary text-sm font-semibold text-cream shadow-soft hover:bg-primary-700",
          )}
        >
          Proceed to checkout
        </Link>
        {!authenticated ? (
          <p className="mt-3 text-center text-[11px] text-muted-foreground">
            You can review delivery before signing in.{" "}
            <Link href="/login?next=/checkout" className="text-primary underline underline-offset-2">
              Sign in
            </Link>{" "}
            for faster checkout.
          </p>
        ) : null}
        <p className="mt-4 text-center text-[11px] text-muted-foreground">
          Secure payment by Paystack · Card, mobile money, bank transfer
        </p>
      </aside>
    </div>
  );
}
