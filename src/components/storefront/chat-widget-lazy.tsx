"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { MessageCircle } from "lucide-react";

const ChatWidget = dynamic(
  () => import("@/components/storefront/chat-widget").then((m) => m.ChatWidget),
  { ssr: false },
);

export function ChatWidgetLazy({ authed }: { authed: boolean }) {
  const [opened, setOpened] = useState(false);

  if (opened) return <ChatWidget authed={authed} initialOpen />;

  return (
    <button
      type="button"
      onClick={() => setOpened(true)}
      className="fixed bottom-5 right-5 z-50 flex h-14 items-center gap-2 rounded-full bg-forest px-5 text-sm font-semibold text-cream shadow-lift transition-transform hover:scale-[1.02]"
      aria-label="Open shop assistant"
    >
      <MessageCircle className="h-5 w-5" />
      <span className="hidden sm:inline">Ask Melo</span>
    </button>
  );
}
