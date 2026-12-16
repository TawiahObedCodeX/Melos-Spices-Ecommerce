import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Badge, EmptyState } from "@/components/ui/card";
import { MarkAllReadButton } from "@/components/account/mark-all-read";
import { Bell } from "lucide-react";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Notifications",
  robots: { index: false, follow: true },
};

export default async function NotificationsPage() {
  const user = await requireUser("/account/notifications");

  const notifications = await db.orm.public.Notification.where({
    userId: user.id,
    channel: "IN_APP",
  })
    .orderBy((n) => n.createdAt.desc())
    .limit(100)
    .all();

  const unread = notifications.filter((entry) => entry.status !== "READ").length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="eyebrow">In-app notices</p>
          <h1 className="mt-2 font-display text-[30px] leading-tight text-forest sm:text-[36px]">
            Notifications
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {unread} unread of {notifications.length} notice{notifications.length === 1 ? "" : "s"}.
          </p>
        </div>
        <MarkAllReadButton disabled={unread === 0} />
      </div>

      <div className="mt-6">
        {notifications.length === 0 ? (
          <EmptyState
            title="No notifications yet"
            description="Order updates, receipts and support replies will appear here."
            icon={<Bell className="h-8 w-8" />}
          />
        ) : (
          <ul className="space-y-2">
            {notifications.map((entry) => {
              const isUnread = entry.status !== "READ";
              return (
                <li
                  key={entry.id}
                  className={`rounded-2xl border p-4 ${
                    isUnread ? "border-forest/25 bg-forest/[0.03]" : "border-border bg-surface"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-[13px] font-semibold text-forest">{entry.title}</p>
                    <div className="flex items-center gap-2">
                      {isUnread ? <Badge tone="forest">New</Badge> : null}
                      <span className="text-[11px] text-muted-foreground">{formatDateTime(entry.createdAt)}</span>
                    </div>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-muted-foreground">
                    {entry.body}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
