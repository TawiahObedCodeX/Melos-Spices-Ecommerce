"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";

export function MarkAllReadButton({ disabled }: { disabled?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function markAll() {
    setLoading(true);
    try {
      const response = await fetch("/api/account/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!response.ok) throw new Error("Could not mark notifications read.");
      toast.success("All notifications marked read");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not mark notifications read.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={markAll}
      disabled={loading || disabled}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-[12px] font-semibold text-forest hover:bg-background disabled:opacity-50"
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />}
      Mark all read
    </button>
  );
}
