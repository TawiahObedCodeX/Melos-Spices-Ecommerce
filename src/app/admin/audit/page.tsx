import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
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

  const where = {
    ...(action ? { action: { contains: action, mode: "insensitive" as const } } : {}),
    ...(q
      ? {
          OR: [
            { entityType: { contains: q, mode: "insensitive" as const } },
            { entityId: { contains: q, mode: "insensitive" as const } },
            { actor: { name: { contains: q, mode: "insensitive" as const } } },
            { actor: { email: { contains: q, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };

  const [logs, total, actions] = await Promise.all([
    db.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { actor: { select: { name: true, email: true } } },
    }),
    db.auditLog.count({ where }),
    db.auditLog.groupBy({ by: ["action"], _count: { _all: true }, orderBy: { _count: { action: "desc" } }, take: 12 }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <AdminPageHeader
        eyebrow="Settings"
        title="Audit log"
        description="Append-only record of privileged actions: sign-ins, staff changes, order transitions, refunds, catalogue edits and settings updates."
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        <Link href="/admin/audit" className={`rounded-full px-3 py-1.5 text-[12px] font-medium ${!action ? "bg-forest text-cream" : "border border-line bg-surface text-stone hover:text-forest"}`}>All</Link>
        {actions.map((entry) => (
          <Link key={entry.action} href={`/admin/audit?action=${encodeURIComponent(entry.action)}`} className={`rounded-full px-3 py-1.5 text-[11px] font-medium ${action === entry.action ? "bg-forest text-cream" : "border border-line bg-surface text-stone hover:text-forest"}`}>
            {entry.action} ({entry._count._all})
          </Link>
        ))}
      </div>

      <form className="mb-4 flex flex-wrap gap-2" action="/admin/audit">
        <input name="q" defaultValue={q} placeholder="Search actor, entity type or ID" className="h-10 min-w-[260px] flex-1 rounded-xl border border-line bg-surface px-3.5 text-[13px] focus:border-forest focus:outline-none" />
        {action ? <input type="hidden" name="action" value={action} /> : null}
        <button type="submit" className="h-10 rounded-xl bg-forest px-4 text-[13px] font-semibold text-cream">Search</button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[12px]">
            <thead className="bg-cream/60 text-[10px] uppercase tracking-[0.12em] text-stone">
              <tr>
                <th className="px-4 py-3 font-semibold">When</th>
                <th className="px-3 py-3 font-semibold">Actor</th>
                <th className="px-3 py-3 font-semibold">Action</th>
                <th className="px-3 py-3 font-semibold">Entity</th>
                <th className="px-3 py-3 font-semibold">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-stone">No audit entries match this filter.</td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="align-top hover:bg-cream/40">
                    <td className="whitespace-nowrap px-4 py-3 text-[11px] text-stone">{formatDateTime(log.createdAt)}</td>
                    <td className="px-3 py-3">
                      {log.actor ? (
                        <>
                          <p className="text-ink">{log.actor.name}</p>
                          <p className="text-[10px] text-stone">{log.actor.email}</p>
                        </>
                      ) : (
                        <span className="text-stone">System</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone="forest">{log.action}</Badge>
                    </td>
                    <td className="px-3 py-3 text-stone">
                      {log.entityType}
                      {log.entityId ? <span className="block font-mono text-[10px]">{log.entityId}</span> : null}
                    </td>
                    <td className="max-w-[260px] px-3 py-3">
                      {log.metadata ? (
                        <pre className="overflow-x-auto rounded bg-cream px-2 py-1 font-mono text-[10px] text-stone">
                          {JSON.stringify(log.metadata)}
                        </pre>
                      ) : (
                        <span className="text-stone">—</span>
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
