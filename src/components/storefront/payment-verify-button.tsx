"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

export function PaymentVerifyButton({ reference }: { reference: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function verify() {
    setLoading(true);
    try {
      const response = await fetch("/api/payments/paystack/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? "Payment is not confirmed yet.");
      toast.success("Payment confirmed.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment is not confirmed yet.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={verify}
      disabled={loading}
      className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-forest px-5 text-[13px] font-semibold text-cream disabled:opacity-60"
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      Check payment status
    </button>
  );
}
