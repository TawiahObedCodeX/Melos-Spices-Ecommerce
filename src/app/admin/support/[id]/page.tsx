import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireStaffPage, userHasPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { Badge } from "@/components/ui/card";
import { SUPPORT_STATUS_LABELS } from "@/lib/constants";
import { formatDateTime, cn } from "@/lib/utils";
import { replySupportAction } from "@/app/admin/actions";

export const metadata: Metadata = {
  title: "Support conversation",
  robots: { index: false, follow: false },
};

export default async function AdminSupportDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const user = await requireStaffPage(PERMISSIONS.SUPPORT_VIEW);
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const canManage = userHasPermission(user, PERMISSIONS.SUPPORT_MANAGE);

  const conversation = await db.orm.public.SupportConversation.whereUnique({ id })
    .include("user", (u) => u.select("name", "email", "phone"))
    .include("order", (o) => o.select("id", "orderNumber", "status", "grandTotal"))
    .include("assignedTo", (a) => a.select("name"))
    .include("messages", (m) =>
      m.orderBy((x) => x.createdAt.asc()).include("sender", (u) => u.select("name")),
    )
    .first();
  if (!conversation) notFound();

  return (
    <div>
      <Link href="/admin/support" className="mb-3 inline-flex items-center gap-1 text-[12px] font-medium text-stone hover:text-forest">
        <ArrowLeft className="h-3.5 w-3.5" /> Support inbox
      </Link>
      <AdminPageHeader
        eyebrow="Support"
        title={conversation.subject}
        description={`${conversation.user?.name ?? conversation.customerEmail} · opened ${formatDateTime(conversation.createdAt)}`}
        actions={
          <Badge tone={conversation.status === "OPEN" ? "clay" : conversation.status === "PENDING" ? "warning" : conversation.status === "RESOLVED" ? "success" : "neutral"}>
            {SUPPORT_STATUS_LABELS[conversation.status] ?? conversation.status}
          </Badge>
        }
      />
      <AdminNotice saved={query.saved} error={query.error} />

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border border-line bg-surface">
          <div className="max-h-[520px] space-y-3 overflow-y-auto p-5">
            {conversation.messages.map((message) => {
              const mine = message.author === "STAFF";
              return (
                <div key={message.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed",
                      message.isInternal
                        ? "border border-dashed border-gold/50 bg-gold/10 text-ink"
                        : mine
                          ? "bg-forest text-cream"
                          : "bg-cream text-ink",
                    )}
                  >
                    <p className="whitespace-pre-line">{message.body}</p>
                    <p className={cn("mt-1 text-[10px]", mine && !message.isInternal ? "text-cream/55" : "text-stone")}>
                      {message.isInternal ? "Internal note · " : ""}
                      {message.sender?.name ?? (message.author === "CUSTOMER" ? "Customer" : "System")} · {formatDateTime(message.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {canManage ? (
            <form action={replySupportAction} className="border-t border-line p-5">
              <input type="hidden" name="conversationId" value={conversation.id} />
              <input type="hidden" name="returnTo" value={`/admin/support/${conversation.id}`} />
              <textarea
                name="body"
                rows={4}
                required
                placeholder="Write a reply to the customer, or an internal note…"
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-[13px] focus:border-forest focus:outline-none"
              />
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.1em] text-stone">Set status</label>
                  <select name="status" defaultValue={conversation.status} className="h-9 rounded-lg border border-line bg-surface px-2.5 text-[12px] focus:border-forest focus:outline-none">
                    <option value="OPEN">Open</option>
                    <option value="PENDING">Pending customer</option>
                    <option value="RESOLVED">Resolved</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                </div>
                <label className="flex h-9 items-center gap-2 text-[12px] text-ink">
                  <input type="checkbox" name="isInternal" className="h-4 w-4 rounded border-line accent-forest" />
                  Internal note (not sent)
                </label>
                <button type="submit" className="ml-auto h-9 rounded-full bg-forest px-5 text-[12px] font-semibold text-cream">Send</button>
              </div>
            </form>
          ) : (
            <p className="border-t border-line px-5 py-3 text-[12px] text-stone">You have read-only access to support conversations.</p>
          )}
        </section>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-line bg-surface p-5 text-[13px] leading-6 text-stone">
            <h2 className="font-display text-lg text-forest">Customer</h2>
            <p className="mt-1 font-medium text-ink">{conversation.user?.name ?? "Guest"}</p>
            <p>{conversation.user?.email ?? conversation.customerEmail}</p>
            {conversation.user?.phone ? <p>{conversation.user.phone}</p> : null}
          </section>
          {conversation.order ? (
            <section className="rounded-2xl border border-line bg-surface p-5 text-[13px]">
              <h2 className="font-display text-lg text-forest">Related order</h2>
              <Link href={`/admin/orders/${conversation.order.id}`} className="mt-1 block font-mono text-[12px] font-semibold text-clay hover:underline">
                {conversation.order.orderNumber}
              </Link>
              <p className="mt-1 text-[11px] text-stone">Status {conversation.order.status.replace(/_/g, " ").toLowerCase()}</p>
            </section>
          ) : null}
          <section className="rounded-2xl border border-line bg-surface p-5 text-[12px] text-stone">
            <h2 className="font-display text-lg text-forest">Details</h2>
            <p className="mt-1">Assignee: {conversation.assignedTo?.name ?? "Unassigned"}</p>
            <p>Priority: {conversation.priority.toLowerCase()}</p>
            <p>Last activity: {formatDateTime(conversation.lastMessageAt)}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
