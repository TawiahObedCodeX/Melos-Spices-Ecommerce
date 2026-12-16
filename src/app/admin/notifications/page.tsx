import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader } from "@/components/admin/admin-page";
import { Badge, Stat } from "@/components/ui/card";
import { Pagination } from "@/components/storefront/pagination";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Notifications",
  robots: { index: false, follow: false },
};

const CHANNELS = ["EMAIL", "IN_APP", "SMS"] as const;
const STATUSES = ["PENDING", "SENT", "FAILED", "READ"] as const;

export default async function AdminNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ channel?: string; status?: string; page?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.NOTIFICATIONS_VIEW);
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const pageSize = 25;
  const channel = CHANNELS.includes(query.channel as never) ? query.channel : undefined;
  const status = STATUSES.includes(query.status as never) ? query.status : undefined;

  let collection = db.orm.public.Notification.where({});
  if (channel) {
    collection = collection.where({ channel: channel as never });
  }
  if (status) {
    collection = collection.where({ status: status as never });
  }

  const [notifications, totalAggregate, failedAggregate, pendingAggregate] = await Promise.all([
    collection
      .orderBy((n) => n.createdAt.desc())
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .include("user", (u) => u.select("name", "email"))
      .all(),
    collection.aggregate((a) => ({ count: a.count() })),
    db.orm.public.Notification.where({ status: "FAILED" }).aggregate((a) => ({ count: a.count() })),
    db.orm.public.Notification.where({ status: "PENDING" }).aggregate((a) => ({ count: a.count() })),
  ]);
  const total = totalAggregate.count;
  const failed = failedAggregate.count;
  const pending = pendingAggregate.count;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const buildHref = (next: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const merged = { channel, status, ...next };
    for (const [key, value] of Object.entries(merged)) if (value) params.set(key, value);
    const qs = params.toString();
    return `/admin/notifications${qs ? `?${qs}` : ""}`;
  };

  return (
    <div>
      <AdminPageHeader
        eyebrow="Service"
        title="Notifications"
        description="Outbox for every notification the platform attempted. Failed rows include the reason, so missing SMTP credentials are visible rather than hidden."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Visible" value={total} hint="Filtered view" />
        <Stat label="Failed" value={failed} hint="All channels" tone="clay" />
        <Stat label="Pending" value={pending} hint="Queued or retrying" tone="gold" />
        <Stat label="Channels" value={CHANNELS.length} hint="Email, in-app, SMS" />
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        <Link href="/admin/notifications" className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${!channel && !status ? "bg-forest text-white" : "border border-border bg-surface text-muted-foreground hover:text-forest"}`}>All</Link>
        {CHANNELS.map((entry) => (
          <Link key={entry} href={buildHref({ channel: entry })} className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${channel === entry ? "bg-forest text-white" : "border border-border bg-surface text-muted-foreground hover:text-forest"}`}>
            {entry}
          </Link>
        ))}
        {STATUSES.map((entry) => (
          <Link key={entry} href={buildHref({ status: entry })} className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${status === entry ? "bg-forest text-white" : "border border-border bg-surface text-muted-foreground hover:text-forest"}`}>
            {entry}
          </Link>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-[13px]">
            <thead className="bg-background text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Notification</th>
                <th className="px-3 py-3 font-semibold">Recipient</th>
                <th className="px-3 py-3 font-semibold">Channel</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-3 py-3 font-semibold">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {notifications.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">No notifications match this filter.</td>
                </tr>
              ) : (
                notifications.map((notification) => (
                  <tr key={notification.id} className="hover:bg-background/80">
                    <td className="px-4 py-3">
                      <p className="font-medium text-forest">{notification.title}</p>
                      <p className="line-clamp-1 text-[12px] text-muted-foreground">{notification.template}</p>
                      {notification.error ? <p className="mt-0.5 text-[12px] text-error">{notification.error}</p> : null}
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {notification.user?.name ?? notification.email ?? notification.phone ?? "—"}
                      {notification.user?.email ? <span className="block text-[12px]">{notification.user.email}</span> : null}
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{notification.channel}</td>
                    <td className="px-3 py-3">
                      <Badge tone={notification.status === "SENT" || notification.status === "READ" ? "success" : notification.status === "FAILED" ? "error" : "warning"}>
                        {notification.status.toLowerCase()}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-[12px] text-muted-foreground">{formatDateTime(notification.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4">
        <Pagination page={page} pageCount={pageCount} basePath="/admin/notifications" params={{ channel, status }} />
      </div>
    </div>
  );
}
