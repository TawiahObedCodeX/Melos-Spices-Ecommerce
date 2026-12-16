"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageCircle, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";
import { SUPPORT_STATUS_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";
import { cn } from "@/lib/utils";

interface SupportThread {
  id: string;
  subject: string;
  status: string;
  lastMessageAt: string;
  orderNumber: string | null;
  messages: Array<{
    id: string;
    author: string;
    body: string;
    createdAt: string;
  }>;
}

export function SupportClient({
  threads,
  orders,
  preselectedOrderId,
}: {
  threads: SupportThread[];
  orders: Array<{ id: string; orderNumber: string }>;
  preselectedOrderId?: string;
}) {
  const router = useRouter();
  const [activeId, setActiveId] = useState(threads[0]?.id ?? null);
  const [composing, setComposing] = useState(threads.length === 0);
  const [message, setMessage] = useState("");
  const [subject, setSubject] = useState("");
  const [orderId, setOrderId] = useState(preselectedOrderId ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = useMemo(() => threads.find((thread) => thread.id === activeId) ?? null, [threads, activeId]);
  const isClosed = active?.status === "CLOSED";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (message.trim().length < 2) {
      setError("Write a short message first.");
      return;
    }
    if (composing && subject.trim().length < 3) {
      setError("Add a subject for your message.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/account/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          composing
            ? { subject, message, orderId: orderId || undefined }
            : { conversationId: active?.id, message },
        ),
      });
      const payload = (await response.json().catch(() => null)) as
        | { message?: string; error?: string; conversationId?: string }
        | null;
      if (!response.ok) throw new Error(payload?.error ?? "Could not send your message.");
      toast.success(payload?.message ?? "Message sent.");
      setMessage("");
      setSubject("");
      setComposing(false);
      if (payload?.conversationId) setActiveId(payload.conversationId);
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not send your message.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
      <aside>
        <button
          type="button"
          onClick={() => {
            setComposing(true);
            setActiveId(null);
            setError(null);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-forest px-4 py-2.5 text-[13px] font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> New message
        </button>

        <ul className="mt-3 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
          {threads.length === 0 ? (
            <li className="px-4 py-5 text-[13px] text-muted-foreground">No conversations yet.</li>
          ) : (
            threads.map((thread) => (
              <li key={thread.id}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(thread.id);
                    setComposing(false);
                    setError(null);
                  }}
                  className={cn(
                    "w-full px-4 py-3 text-left transition-colors hover:bg-background",
                    activeId === thread.id && !composing && "bg-background",
                  )}
                >
                  <p className="truncate text-[13px] font-semibold text-forest">{thread.subject}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {SUPPORT_STATUS_LABELS[thread.status] ?? thread.status}
                    {thread.orderNumber ? ` · ${thread.orderNumber}` : ""}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground/80">{formatDateTime(thread.lastMessageAt)}</p>
                </button>
              </li>
            ))
          )}
        </ul>
      </aside>

      <section className="rounded-2xl border border-border bg-surface">
        {composing ? (
          <form onSubmit={submit} className="p-5">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-primary" />
              <h2 className="font-display text-lg text-forest">Start a conversation</h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Our team replies within one business day. For order issues, include the order number below.
            </p>
            {error ? <div className="mt-3"><Alert tone="error">{error}</Alert></div> : null}
            <div className="mt-4 space-y-3">
              <div>
                <Label htmlFor="subject">Subject</Label>
                <Input
                  id="subject"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder="Question about my order"
                  maxLength={160}
                />
              </div>
              {orders.length > 0 ? (
                <div>
                  <Label htmlFor="orderId">
                    Related order <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Select id="orderId" value={orderId} onChange={(event) => setOrderId(event.target.value)}>
                    <option value="">No specific order</option>
                    {orders.map((order) => (
                      <option key={order.id} value={order.id}>
                        {order.orderNumber}
                      </option>
                    ))}
                  </Select>
                </div>
              ) : null}
              <div>
                <Label htmlFor="message">Message</Label>
                <Textarea
                  id="message"
                  rows={5}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  maxLength={5000}
                  placeholder="Tell us what you need help with…"
                />
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <Button type="submit" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Send message
              </Button>
              {threads.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setComposing(false);
                    setActiveId(threads[0]?.id ?? null);
                    setError(null);
                  }}
                >
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        ) : active ? (
          <div className="flex min-h-[380px] flex-col">
            <div className="border-b border-border px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg text-forest">{active.subject}</h2>
                <span className="rounded-full bg-forest/8 px-2.5 py-1 text-[11px] font-semibold text-forest">
                  {SUPPORT_STATUS_LABELS[active.status] ?? active.status}
                </span>
              </div>
              {active.orderNumber ? (
                <p className="mt-0.5 text-xs text-muted-foreground">Order {active.orderNumber}</p>
              ) : null}
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5" style={{ maxHeight: 440 }}>
              {active.messages.map((entry) => {
                const mine = entry.author === "CUSTOMER";
                return (
                  <div key={entry.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                    <div
                      className={cn(
                        "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed",
                        mine ? "bg-forest text-white" : "bg-background text-forest",
                      )}
                    >
                      <p className="whitespace-pre-line">{entry.body}</p>
                      <p className={cn("mt-1 text-[10px]", mine ? "text-cream/55" : "text-muted-foreground")}>
                        {mine ? "You" : "Melo's team"} · {formatDateTime(entry.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-border p-4">
              {isClosed ? (
                <p className="text-[13px] text-muted-foreground">
                  This conversation is closed. Start a new message if you still need help.
                </p>
              ) : (
                <form onSubmit={submit}>
                  {error ? <p className="mb-2 text-xs text-error">{error}</p> : null}
                  <Textarea
                    rows={2}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    maxLength={5000}
                    placeholder="Write a reply…"
                    aria-label="Reply"
                  />
                  <div className="mt-2 flex justify-end">
                    <Button type="submit" size="sm" disabled={loading}>
                      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                      Send reply
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        ) : (
          <div className="flex min-h-[300px] flex-col items-center justify-center p-8 text-center">
            <MessageCircle className="h-8 w-8 text-muted-foreground" />
            <p className="mt-3 font-display text-lg text-forest">Choose a conversation</p>
            <p className="mt-1 text-sm text-muted-foreground">Or start a new message to our support team.</p>
          </div>
        )}
      </section>
    </div>
  );
}
