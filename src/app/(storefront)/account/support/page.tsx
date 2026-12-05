import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { SupportClient } from "@/components/account/support-client";

export const metadata: Metadata = {
  title: "Support",
  robots: { index: false, follow: true },
};

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const user = await requireUser("/account/support");
  const { order } = await searchParams;

  const [conversations, orders] = await Promise.all([
    db.supportConversation.findMany({
      where: { userId: user.id },
      orderBy: { lastMessageAt: "desc" },
      take: 30,
      include: {
        order: { select: { orderNumber: true } },
        messages: {
          where: { isInternal: false },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    db.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, orderNumber: true },
    }),
  ]);

  const preselected = order && orders.some((entry) => entry.id === order) ? order : undefined;

  return (
    <div>
      <div className="border-b border-line pb-5">
        <p className="label-caps">Help centre</p>
        <h1 className="mt-2 font-display text-[30px] leading-tight text-forest sm:text-[36px]">
          We are here to help
        </h1>
        <p className="mt-1.5 max-w-xl text-sm leading-7 text-stone">
          Ask about an order, a delivery, an ingredient or a return. Replies are written by our team, not an
          automated bot.
        </p>
      </div>

      <div className="mt-6">
        <SupportClient
          preselectedOrderId={preselected}
          orders={orders}
          threads={conversations.map((conversation) => ({
            id: conversation.id,
            subject: conversation.subject,
            status: conversation.status,
            lastMessageAt: conversation.lastMessageAt.toISOString(),
            orderNumber: conversation.order?.orderNumber ?? null,
            messages: conversation.messages.map((message) => ({
              id: message.id,
              author: message.author,
              body: message.body,
              createdAt: message.createdAt.toISOString(),
            })),
          }))}
        />
      </div>
    </div>
  );
}
