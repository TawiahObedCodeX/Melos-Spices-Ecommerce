"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Textarea, Label } from "@/components/ui/input";

export function OrderCancelForm({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (reason.trim().length < 3) {
      setError("Tell us why you are cancelling (at least 3 characters).");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(`/api/orders/${orderId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { message?: string; error?: string }
        | null;
      if (!response.ok) throw new Error(payload?.error ?? "Could not cancel this order.");
      toast.success(payload?.message ?? "Order cancelled.");
      setOpen(false);
      setReason("");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not cancel this order.");
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-error/30 px-4 text-[13px] font-semibold text-error hover:bg-error/5"
      >
        <XCircle className="h-4 w-4" /> Cancel this order
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-error/25 bg-error/5 p-4">
      <p className="text-sm font-semibold text-error">Cancel order</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Reserved stock is released immediately. If the order was already paid, a refund is logged for the
        team to process against the original payment.
      </p>
      <div className="mt-3">
        <Label htmlFor="cancel-reason">Reason</Label>
        <Textarea
          id="cancel-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={2}
          maxLength={500}
          placeholder="Why are you cancelling?"
        />
      </div>
      {error ? <p className="mt-2 text-xs text-error">{error}</p> : null}
      <div className="mt-3 flex gap-2">
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-9 items-center gap-2 rounded-full bg-error px-4 text-[13px] font-semibold text-white disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          Confirm cancellation
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="inline-flex h-9 items-center rounded-full border border-border px-4 text-[13px] font-medium text-muted-foreground"
        >
          Keep order
        </button>
      </div>
    </form>
  );
}
