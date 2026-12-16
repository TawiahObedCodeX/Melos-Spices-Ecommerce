"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { mutateCart } from "@/lib/cart-client";
import { cn } from "@/lib/utils";

export function QuickAddButton({
  variantId,
  name,
  label = "Add to cart",
  className,
}: {
  variantId: string;
  name: string;
  label?: string;
  className?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function add() {
    setLoading(true);
    try {
      await mutateCart({ variantId, quantity: 1, mode: "add" });
      toast.success(`${name} added to your cart`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add to cart");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={add}
      disabled={loading}
      className={cn(
        "flex h-10 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-[12px] font-semibold text-white shadow-lift transition-all duration-200 hover:bg-primary-700 disabled:opacity-70",
        className,
      )}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
      {loading ? "Adding…" : label}
    </button>
  );
}
