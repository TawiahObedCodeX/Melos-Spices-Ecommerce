"use client";

import { useId, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function NewsletterForm({
  compact = false,
  tone = "light",
}: {
  compact?: boolean;
  tone?: "light" | "dark";
}) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");
  const emailId = useId();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!email.trim()) return;
    setStatus("loading");
    try {
      const response = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string; message?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? "Could not subscribe.");
      toast.success(payload?.message ?? "You're on the list.");
      setStatus("done");
      setEmail("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not subscribe.");
      setStatus("idle");
    }
  }

  if (status === "done") {
    return (
      <p className={cn("text-sm", tone === "dark" ? "text-cream/80" : "text-muted-foreground")} role="status" aria-live="polite">
        Thank you — you’re subscribed.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className={compact ? "flex gap-2" : "mt-4 flex flex-col gap-2 sm:flex-row"}>
      <label htmlFor={emailId} className="sr-only">
        Email address
      </label>
      <input
        id={emailId}
        type="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="Your email address"
        className={cn(
          "h-12 min-w-0 flex-1 rounded-full border px-5 text-sm text-forest placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2",
          tone === "dark"
            ? "border-cream/20 bg-background text-forest focus:border-accent focus:ring-accent/30"
            : "border-border bg-surface focus:border-primary focus:ring-primary/15",
        )}
      />
      <button
        type="submit"
        disabled={status === "loading"}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-700 disabled:opacity-70"
      >
        {status === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Subscribe
        {status === "loading" ? null : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
      </button>
    </form>
  );
}
