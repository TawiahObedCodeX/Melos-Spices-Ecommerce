"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function ReviewForm({ productId }: { productId: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (body.trim().length < 10) {
      toast.error("Please write at least 10 characters.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, rating, title: title || undefined, body }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { message?: string; error?: string }
        | null;
      if (!response.ok) throw new Error(payload?.error ?? "Could not submit your review.");
      toast.success(payload?.message ?? "Review submitted for moderation.");
      setSent(true);
      setBody("");
      setTitle("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit your review.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-2xl border border-success/30 bg-success/5 p-5 text-sm text-success">
        Thank you — your review is waiting for moderation. It will appear here once approved.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-surface p-5">
      <p className="font-display text-lg text-forest">Write a review</p>
      <p className="mt-1 text-xs text-muted-foreground">Reviews are moderated before they appear on the storefront.</p>

      <div className="mt-4">
        <p className="mb-1.5 text-[13px] font-medium text-forest">Your rating</p>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRating(value)}
              aria-label={`${value} star${value === 1 ? "" : "s"}`}
              aria-pressed={rating === value}
              className="p-0.5"
            >
              <Star
                className={cn(
                  "h-6 w-6",
                  value <= rating ? "fill-gold text-accent" : "fill-line text-line",
                )}
              />
            </button>
          ))}
        </div>
      </div>

      <label htmlFor="review-title" className="mb-1.5 mt-4 block text-[13px] font-medium text-forest">
        Title <span className="font-normal text-muted-foreground">(optional)</span>
      </label>
      <input
        id="review-title"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        maxLength={120}
        className="h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm focus:border-primary focus:outline-none"
        placeholder="A short headline"
      />
      <label htmlFor="review-body" className="mb-1.5 mt-3 block text-[13px] font-medium text-forest">
        Your review
      </label>
      <textarea
        id="review-body"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        required
        minLength={10}
        maxLength={2000}
        rows={4}
        className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none"
        placeholder="How did you cook with it? What did you notice?"
      />
      <button
        type="submit"
        disabled={loading}
        className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-cream shadow-soft hover:bg-primary-700 disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Submit review
      </button>
    </form>
  );
}
