import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader } from "@/components/admin/admin-page";
import { Badge } from "@/components/ui/card";
import { Pagination } from "@/components/storefront/pagination";
import { SUPPORT_STATUS_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Support",
  robots: { index: false, follow: false },
};

export default async function AdminSupportPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.SUPPORT_VIEW);
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const pageSize = 20;
  const status = ["OPEN", "PENDING", "RESOLVED", "CLOSED"].includes(query.status ?? "") ? query.status : undefined;
  const filtered = status
    ? db.orm.public.SupportConversation.where({ status: status as never })
    : db.orm.public.SupportConversation;

  const [conversations, totalAggregate, openAggregate] = await Promise.all([
    filtered
      .orderBy((c) => c.lastMessageAt.desc())
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .include("user", (u) => u.select("name", "email"))
      .include("order", (o) => o.select("id", "orderNumber"))
      .include("assignedTo", (a) => a.select("name"))
      .include("messages", (m) =>
        m.orderBy((x) => x.createdAt.desc()).limit(1).select("body", "author", "createdAt"),
      )
      .all(),
    filtered.aggregate((a) => ({ count: a.count() })),
    db.orm.public.SupportConversation.where((c) => c.status.in(["OPEN", "PENDING"])).aggregate((a) => ({
      count: a.count(),
    })),
  ]);
  const total = totalAggregate.count;
  const openCount = openAggregate.count;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <AdminPageHeader
        eyebrow="Service"
        title="Support inbox"
        description={`${openCount} open or pending conversation${openCount === 1 ? "" : "s"}. Replies are delivered to the customer account and in-app notifications.`}
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        <Link href="/admin/support" className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${!status ? "bg-forest text-white" : "border border-border bg-surface text-muted-foreground hover:text-forest"}`}>All</Link>
        {Object.entries(SUPPORT_STATUS_LABELS).map(([key, label]) => (
          <Link key={key} href={`/admin/support?status=${key}`} className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${status === key ? "bg-forest text-white" : "border border-border bg-surface text-muted-foreground hover:text-forest"}`}>
            {label}
          </Link>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <ul className="divide-y divide-border">
          {conversations.length === 0 ? (
            <li className="px-5 py-10 text-center text-sm text-muted-foreground">No conversations match this filter.</li>
          ) : (
            conversations.map((conversation) => {
              const last = conversation.messages[0];
              return (
                <li key={conversation.id} className="hover:bg-background/80">
                  <Link href={`/admin/support/${conversation.id}`} className="block px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-forest">{conversation.subject}</p>
                        <p className="text-[12px] text-muted-foreground">
                          {conversation.user?.name ?? conversation.customerEmail}
                          {conversation.user?.email ? ` · ${conversation.user.email}` : ""}
                          {conversation.order ? ` · ${conversation.order.orderNumber}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {conversation.assignedTo ? <span className="text-[12px] text-muted-foreground">{conversation.assignedTo.name}</span> : null}
                        <Badge tone={conversation.status === "OPEN" ? "clay" : conversation.status === "PENDING" ? "warning" : conversation.status === "RESOLVED" ? "success" : "neutral"}>
                          {SUPPORT_STATUS_LABELS[conversation.status] ?? conversation.status}
                        </Badge>
                      </div>
                    </div>
                    {last ? (
                      <p className="mt-1.5 line-clamp-1 text-[13px] text-muted-foreground">
                        <span className="font-medium text-forest">{last.author === "CUSTOMER" ? "Customer" : last.author === "STAFF" ? "Staff" : "System"}:</span>{" "}
                        {last.body}
                      </p>
                    ) : null}
                    <p className="mt-1 text-[12px] text-muted-foreground">Last activity {formatDateTime(conversation.lastMessageAt)}</p>
                  </Link>
                </li>
              );
            })
          )}
        </ul>
      </div>

      <div className="mt-4">
        <Pagination page={page} pageCount={pageCount} basePath="/admin/support" params={{ status }} />
      </div>
    </div>
  );
}
