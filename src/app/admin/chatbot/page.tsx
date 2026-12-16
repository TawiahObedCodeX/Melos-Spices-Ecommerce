import type { Metadata } from "next";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader } from "@/components/admin/admin-page";
import { Badge, Stat } from "@/components/ui/card";
import { Pagination } from "@/components/storefront/pagination";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Chatbot",
  robots: { index: false, follow: false },
};

export default async function AdminChatbotPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.CHATBOT_MANAGE);
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const pageSize = 20;

  const [conversations, totalAggregate, messagesAggregate, escalatedAggregate, messageCounts] =
    await Promise.all([
      db.orm.public.ChatbotConversation.orderBy((c) => c.updatedAt.desc())
        .offset((page - 1) * pageSize)
        .limit(pageSize)
        .include("user", (u) => u.select("name", "email"))
        .include("supportTicket", (t) => t.select("id"))
        .include("messages", (m) =>
          m.orderBy((x) => x.createdAt.desc()).limit(1).select("role", "content", "createdAt"),
        )
        .all(),
      db.orm.public.ChatbotConversation.aggregate((a) => ({ count: a.count() })),
      db.orm.public.ChatbotMessage.aggregate((a) => ({ count: a.count() })),
      db.orm.public.ChatbotConversation.where((c) => c.supportTicketId.isNotNull()).aggregate((a) => ({
        count: a.count(),
      })),
      db.orm.public.ChatbotMessage.groupBy("conversationId").aggregate((a) => ({ count: a.count() })),
    ]);
  const total = totalAggregate.count;
  const messages = messagesAggregate.count;
  const escalated = escalatedAggregate.count;
  const messageCountMap = new Map(messageCounts.map((row) => [row.conversationId, row.count]));
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <AdminPageHeader
        eyebrow="Service"
        title="Chatbot conversations"
        description="Every assistant conversation, including which ones were escalated to a human support thread. The assistant answers only from catalogue and account data it is allowed to read."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Conversations" value={total} hint="All time" />
        <Stat label="Messages" value={messages} hint="Customer and assistant" tone="gold" />
        <Stat label="Escalated" value={escalated} hint="Became support tickets" tone="clay" />
        <Stat label="Avg. turns" value={total > 0 ? Math.round(messages / total) : 0} hint="Messages per conversation" />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <ul className="divide-y divide-border">
          {conversations.length === 0 ? (
            <li className="px-5 py-10 text-center text-sm text-muted-foreground">No chatbot conversations yet.</li>
          ) : (
            conversations.map((conversation) => {
              const last = conversation.messages[0];
              return (
                <li key={conversation.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-forest">
                        {conversation.title ?? "Untitled conversation"}
                      </p>
                      <p className="text-[12px] text-muted-foreground">
                        {conversation.user?.name ?? "Guest"}
                        {conversation.user?.email ? ` · ${conversation.user.email}` : ""}
                        {conversation.visitorId ? ` · visitor ${conversation.visitorId.slice(0, 10)}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] text-muted-foreground">{messageCountMap.get(conversation.id) ?? 0} messages</span>
                      {conversation.supportTicket ? <Badge tone="clay">Escalated</Badge> : null}
                    </div>
                  </div>
                  {last ? (
                    <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
                      <span className="font-medium text-forest">{last.role === "USER" ? "Customer" : last.role === "ASSISTANT" ? "Assistant" : last.role}:</span>{" "}
                      {last.content}
                    </p>
                  ) : null}
                  <p className="mt-1 text-[12px] text-muted-foreground">Updated {formatDateTime(conversation.updatedAt)}</p>
                </li>
              );
            })
          )}
        </ul>
      </div>

      <div className="mt-4">
        <Pagination page={page} pageCount={pageCount} basePath="/admin/chatbot" params={{}} />
      </div>
    </div>
  );
}
