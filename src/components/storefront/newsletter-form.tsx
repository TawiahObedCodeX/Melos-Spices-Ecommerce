"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

export function NewsletterForm({ compact = false }: { compact?: boolean }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");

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
    return <p className="text-sm text-stone">Thank you — check your inbox for a welcome note.</p>;
  }

  return (
    <form onSubmit={submit} className={compact ? "flex gap-2" : "mt-4 flex flex-col gap-2 sm:flex-row"}>
      <label htmlFor="newsletter-email" className="sr-only">
        Email address
      </label>
      <input
        id="newsletter-email"
        type="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="Your email address"
        className="h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-sm text-ink placeholder:text-stone/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-accent/25"
      />
      <button
        type="submit"
        disabled={status === "loading"}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-gold px-5 text-sm font-semibold text-forest-900 transition-colors hover:bg-gold-600 disabled:opacity-70"
      >
        {status === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Subscribe
      </button>
    </form>
  );
}
