"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Loader2, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { mutateCart } from "@/lib/cart-client";
import { formatMoney } from "@/lib/utils";
import { EmptyState } from "@/components/ui/card";

interface WishlistEntry {
  id: string;
  productId: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  price: string;
  category: string;
  inStock: boolean;
  variantId: string | null;
}

export function WishlistGrid({ items }: { items: WishlistEntry[] }) {
  const router = useRouter();
  const [entries, setEntries] = useState(items);
  const [busy, setBusy] = useState<string | null>(null);

  async function remove(productId: string) {
    setBusy(productId);
    try {
      const response = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      if (!response.ok) throw new Error("Could not remove that item.");
      setEntries((current) => current.filter((entry) => entry.productId !== productId));
      toast.success("Removed from wishlist");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove that item.");
    } finally {
      setBusy(null);
    }
  }

  async function addToCart(entry: WishlistEntry) {
    if (!entry.variantId) {
      toast.error("This product is currently unavailable.");
      return;
    }
    setBusy(entry.productId);
    try {
      await mutateCart({ variantId: entry.variantId, quantity: 1, mode: "add" });
      toast.success(`${entry.name} added to your cart`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add to cart");
    } finally {
      setBusy(null);
    }
  }

  if (entries.length === 0) {
    return (
      <EmptyState
        title="Your wishlist is empty"
        description="Tap the heart on any spice to keep it here for later."
        icon={<Image src="/images/melos/ginger-garlic-mix.png" alt="" width={96} height={96} className="h-24 w-24 rounded-2xl object-cover" />}
        action={
          <Link href="/shop" className="rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-white">
            Find something you love
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
      {entries.map((entry) => {
        const loading = busy === entry.productId;
        return (
          <div key={entry.id} className="overflow-hidden rounded-2xl border border-border bg-surface">
            <Link href={`/product/${entry.slug}`} className="relative block aspect-square bg-sand">
              {entry.imageUrl ? (
                <Image src={entry.imageUrl} alt={entry.name} fill sizes="(max-width: 1024px) 50vw, 33vw" className="object-cover" />
              ) : null}
              {!entry.inStock ? (
                <span className="absolute left-2 top-2 rounded-full bg-ink/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                  Sold out
                </span>
              ) : null}
            </Link>
            <div className="p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                {entry.category}
              </p>
              <Link
                href={`/product/${entry.slug}`}
                className="mt-1 block font-display text-[16px] leading-snug text-forest hover:text-primary"
              >
                {entry.name}
              </Link>
              <p className="mt-1 text-sm font-semibold text-forest">{formatMoney(Number(entry.price))}</p>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => addToCart(entry)}
                  disabled={loading || !entry.inStock || !entry.variantId}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-forest text-[12px] font-semibold text-cream disabled:opacity-50"
                >
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShoppingBag className="h-3.5 w-3.5" />}
                  Add to cart
                </button>
                <button
                  type="button"
                  onClick={() => remove(entry.productId)}
                  disabled={loading}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground hover:border-error/40 hover:text-error disabled:opacity-50"
                  aria-label={`Remove ${entry.name} from wishlist`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
