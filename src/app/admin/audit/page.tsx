import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { or } from "@prisma/orm-postgres/orm-client";
import { AdminPageHeader } from "@/components/admin/admin-page";
import { Badge } from "@/components/ui/card";
import { Pagination } from "@/components/storefront/pagination";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Audit log",
  robots: { index: false, follow: false },
};

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; action?: string; page?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.AUDIT_VIEW);
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const pageSize = 30;
  const q = (query.q ?? "").trim();
  const action = (query.action ?? "").trim();

  const pattern = `%${q}%`;
  let logQuery = db.orm.public.AuditLog.where({});
  if (action) {
    logQuery = logQuery.where((log) => log.action.ilike(`%${action}%`));
  }
  if (q) {
    logQuery = logQuery.where((log) =>
      or(
        log.entityType.ilike(pattern),
        log.entityId.ilike(pattern),
        log.actor.some((actor) => actor.name.ilike(pattern)),
        log.actor.some((actor) => actor.email.ilike(pattern)),
      ),
    );
  }

  const [logs, totalAggregate, actionsRaw] = await Promise.all([
    logQuery
      .orderBy((log) => log.createdAt.desc())
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .include("actor", (actor) => actor.select("name", "email"))
      .all(),
    logQuery.aggregate((a) => ({ count: a.count() })),
    db.orm.public.AuditLog.groupBy("action").aggregate((a) => ({ count: a.count() })),
  ]);
  const total = totalAggregate.count;
  const actions = [...actionsRaw].sort((a, b) => b.count - a.count).slice(0, 12);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <AdminPageHeader
        eyebrow="Settings"
        title="Audit log"
        description="Append-only record of privileged actions: sign-ins, staff changes, order transitions, refunds, catalogue edits and settings updates."
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        <Link href="/admin/audit" className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${!action ? "bg-forest text-white" : "border border-border bg-surface text-muted-foreground hover:text-forest"}`}>All</Link>
        {actions.map((entry) => (
          <Link key={entry.action} href={`/admin/audit?action=${encodeURIComponent(entry.action)}`} className={`rounded-full px-3 py-1.5 text-[12px] font-medium ${action === entry.action ? "bg-forest text-white" : "border border-border bg-surface text-muted-foreground hover:text-forest"}`}>
            {entry.action} ({entry.count})
          </Link>
        ))}
      </div>

      <form className="mb-4 flex flex-wrap gap-2" action="/admin/audit">
        <input name="q" defaultValue={q} placeholder="Search actor, entity type or ID" className="h-10 min-w-[260px] flex-1 rounded-xl border border-border bg-surface px-3.5 text-sm focus:border-primary focus:outline-none" />
        {action ? <input type="hidden" name="action" value={action} /> : null}
        <button type="submit" className="h-10 rounded-xl bg-forest px-4 text-sm font-semibold text-white">Search</button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="bg-background text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">When</th>
                <th className="px-3 py-3 font-semibold">Actor</th>
                <th className="px-3 py-3 font-semibold">Action</th>
                <th className="px-3 py-3 font-semibold">Entity</th>
                <th className="px-3 py-3 font-semibold">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">No audit entries match this filter.</td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="align-top hover:bg-background/80">
                    <td className="whitespace-nowrap px-4 py-3 text-[12px] text-muted-foreground">{formatDateTime(log.createdAt)}</td>
                    <td className="px-3 py-3">
                      {log.actor ? (
                        <>
                          <p className="text-forest">{log.actor.name}</p>
                          <p className="text-[12px] text-muted-foreground">{log.actor.email}</p>
                        </>
                      ) : (
                        <span className="text-muted-foreground">System</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone="forest">{log.action}</Badge>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {log.entityType}
                      {log.entityId ? <span className="block font-mono text-[12px]">{log.entityId}</span> : null}
                    </td>
                    <td className="max-w-[260px] px-3 py-3">
                      {log.metadata ? (
                        <pre className="overflow-x-auto rounded bg-background px-2 py-1 font-mono text-[12px] text-muted-foreground">
                          {JSON.stringify(log.metadata)}
                        </pre>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4">
        <Pagination page={page} pageCount={pageCount} basePath="/admin/audit" params={{ q: q || undefined, action: action || undefined }} />
      </div>
    </div>
  );
}
