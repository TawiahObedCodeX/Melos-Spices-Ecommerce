"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { MessageCircle, Send, X } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  "What spice should I use for jollof rice?",
  "How much is delivery to Kumasi?",
  "Show me gift sets under GHS 300",
  "What is your returns policy?",
];

function renderContent(content: string) {
  const parts = content.split(/(https?:\/\/[^\s]+|\/[a-zA-Z0-9][a-zA-Z0-9/_-]*)/g);
  return parts.map((part, index) => {
    if (/^https?:\/\//.test(part) || /^\/[a-zA-Z0-9]/.test(part)) {
      return (
        <a key={index} href={part} className="text-primary underline underline-offset-2" target={part.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
          {part}
        </a>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

export function ChatWidget({ authed, initialOpen = false }: { authed: boolean; initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hello — I'm Melo, the shop assistant. Ask me about a spice, a recipe, delivery or an order in your account.",
    },
  ]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || loading) return;
    setMessages((current) => [...current, { role: "user", content: message }]);
    setInput("");
    setLoading(true);
    try {
      const response = await fetch("/api/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, conversationId: conversationId ?? undefined }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { reply?: string; conversationId?: string; error?: string }
        | null;
      if (!response.ok || !payload?.reply) {
        throw new Error(payload?.error ?? "The assistant is unavailable right now.");
      }
      if (payload.conversationId) setConversationId(payload.conversationId);
      setMessages((current) => [...current, { role: "assistant", content: payload.reply! }]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content:
            error instanceof Error
              ? error.message
              : "Something went wrong. Email hello@melosspices.com and our team will help.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="fixed bottom-5 right-5 z-50 flex h-14 items-center gap-2 rounded-full bg-forest px-5 text-sm font-semibold text-cream shadow-lift transition-transform hover:scale-[1.02]"
        aria-label={open ? "Close shop assistant" : "Open shop assistant"}
        aria-expanded={open}
      >
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
        <span className="hidden sm:inline">{open ? "Close" : "Ask Melo"}</span>
      </button>

      {open ? (
        <div className="fixed bottom-24 right-4 z-50 flex h-[540px] max-h-[calc(100dvh-7rem)] w-[calc(100vw-2rem)] max-w-[380px] flex-col overflow-hidden rounded-3xl border border-border bg-background shadow-lift">
          <div className="flex items-center gap-2.5 border-b border-border bg-forest px-4 py-3.5 text-white">
            <span className="relative h-8 w-8 overflow-hidden rounded-full border border-cream/40 bg-background/15">
              <Image src="/images/branding/chatbot/melos-chatbot-avatar.png" alt="" fill sizes="32px" className="object-cover" />
            </span>
            <div>
              <p className="text-sm font-semibold">Ask Melo</p>
              <p className="text-[11px] text-cream/60">Spice advice, grounded in our live catalogue</p>
            </div>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.map((message, index) => (
              <div
                key={index}
                className={
                  message.role === "user"
                    ? "ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-forest px-3.5 py-2.5 text-[13px] leading-relaxed text-white"
                    : "mr-auto max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-bl-sm border border-border bg-surface px-3.5 py-2.5 text-[13px] leading-relaxed text-forest"
                }
              >
                {renderContent(message.content)}
              </div>
            ))}
            {loading ? (
              <div className="mr-auto flex items-center gap-1.5 rounded-2xl border border-border bg-surface px-4 py-3">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-stone [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-stone [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-stone" />
                <span className="ml-1 text-[11px] text-muted-foreground">Checking the collection…</span>
              </div>
            ) : null}

            {messages.length <= 1 ? (
              <div className="space-y-1.5 pt-1">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => send(suggestion)}
                    className="block w-full rounded-xl border border-border bg-surface/70 px-3 py-2 text-left text-[12px] text-muted-foreground transition-colors hover:border-forest/30 hover:text-forest"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              send(input);
            }}
            className="border-t border-border bg-surface p-3"
          >
            <div className="flex items-end gap-2">
              <label htmlFor="chat-input" className="sr-only">
                Message
              </label>
              <textarea
                id="chat-input"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    send(input);
                  }
                }}
                rows={1}
                maxLength={2000}
                placeholder={authed ? "Ask about spices, delivery or your order…" : "Ask about spices or delivery…"}
                className="max-h-24 min-h-10 flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-[13px] text-forest placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-clay text-white disabled:opacity-40"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-center text-[10px] text-muted-foreground/70">
              AI answers use live store data. For order-specific help, sign in.
            </p>
          </form>
        </div>
      ) : null}
    </>
  );
}
