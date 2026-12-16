"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/card";

export function PaymentCallback({ reference }: { reference?: string }) {
  const router = useRouter();
  const [state, setState] = useState<"working" | "failed" | "missing">(reference ? "working" : "missing");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!reference) return;
    let cancelled = false;
    async function verify() {
      try {
        const response = await fetch("/api/payments/paystack/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference }),
        });
        const payload = (await response.json().catch(() => null)) as
          | { redirect?: string; error?: string }
          | null;
        if (cancelled) return;
        if (!response.ok || !payload?.redirect) {
          setState("failed");
          setMessage(payload?.error ?? "We could not verify this payment.");
          return;
        }
        router.replace(payload.redirect);
      } catch {
        if (!cancelled) {
          setState("failed");
          setMessage("Network error while verifying payment. Do not pay again — check your account or contact support.");
        }
      }
    }
    void verify();
    return () => {
      cancelled = true;
    };
  }, [reference, router]);

  if (state === "working") {
    return (
      <div className="flex flex-col items-center py-10 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-forest" />
        <p className="mt-4 font-display text-xl text-forest">Confirming your payment…</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Keep this page open. We verify the transaction directly with Paystack before marking your order
          paid.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Alert tone="error" title={state === "missing" ? "Payment reference missing" : "Payment not confirmed"}>
        {message ??
          "We did not receive a payment reference. If money left your account, do not pay again — check your orders or contact support."}
      </Alert>
      <div className="flex flex-wrap gap-3">
        <Link href="/account/orders" className="rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-white">
          View my orders
        </Link>
        <Link href="/contact" className="rounded-full border border-forest/25 px-5 py-2.5 text-sm font-semibold text-forest">
          Contact support
        </Link>
      </div>
    </div>
  );
}
