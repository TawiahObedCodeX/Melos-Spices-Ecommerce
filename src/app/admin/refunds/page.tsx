import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { Badge } from "@/components/ui/card";
import { Pagination } from "@/components/storefront/pagination";
import { REFUND_STATUS_LABELS } from "@/lib/constants";
import { formatMoney, formatDateTime } from "@/lib/utils";
import { updateRefundStatusAction } from "@/app/admin/actions";

export const metadata: Metadata = {
  title: "Refunds",
  robots: { index: false, follow: false },
};

const STATUSES = ["REQUESTED", "APPROVED", "PROCESSING", "COMPLETED", "REJECTED", "FAILED"] as const;

export default async function AdminRefundsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string; saved?: string; error?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.REFUNDS_VIEW);
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const pageSize = 20;
  const status = query.status && STATUSES.includes(query.status as never) ? query.status : undefined;

  const filtered = status
    ? db.orm.public.Refund.where({ status: status as never })
    : db.orm.public.Refund;
  const [refunds, totalAggregate] = await Promise.all([
    filtered
      .orderBy((r) => r.createdAt.desc())
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .include("order", (o) =>
        o.select("id", "orderNumber", "customerName", "customerEmail", "grandTotal"),
      )
      .include("requestedBy", (u) => u.select("name"))
      .include("processedBy", (u) => u.select("name"))
      .all(),
    filtered.aggregate((a) => ({ count: a.count() })),
  ]);
  const total = totalAggregate.count;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <AdminPageHeader
        eyebrow="Commerce"
        title="Refunds"
        description="Refund requests raised from orders. Approving here records the decision; completing marks the order refunded. Actual money movement through Paystack remains a manual, recorded step."
      />
      <AdminNotice saved={query.saved} error={query.error} />

      <div className="mb-4 flex flex-wrap gap-1.5">
        <Link
          href="/admin/refunds"
          className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${!status ? "bg-forest text-white" : "border border-border bg-surface text-muted-foreground hover:text-forest"}`}
        >
          All
        </Link>
        {STATUSES.map((entry) => (
          <Link
            key={entry}
            href={`/admin/refunds?status=${entry}`}
            className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${status === entry ? "bg-forest text-white" : "border border-border bg-surface text-muted-foreground hover:text-forest"}`}
          >
            {REFUND_STATUS_LABELS[entry] ?? entry}
          </Link>
        ))}
      </div>

      <div className="space-y-3">
        {refunds.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border bg-surface px-5 py-10 text-center text-sm text-muted-foreground">
            No refunds match this filter.
          </p>
        ) : (
          refunds.map((refund) => (
            <article key={refund.id} className="rounded-2xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/orders/${refund.order!.id}`} className="font-mono text-[13px] font-semibold text-forest hover:underline">
                      {refund.order!.orderNumber}
                    </Link>
                    <Badge
                      tone={
                        refund.status === "COMPLETED"
                          ? "success"
                          : refund.status === "REJECTED" || refund.status === "FAILED"
                            ? "error"
                            : refund.status === "REQUESTED"
                              ? "warning"
                              : "forest"
                      }
                    >
                      {REFUND_STATUS_LABELS[refund.status] ?? refund.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[13px] text-muted-foreground">
                    {refund.order!.customerName} · {refund.order!.customerEmail}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-xl text-primary">{formatMoney(Number(refund.amount))}</p>
                  <p className="text-[12px] text-muted-foreground">of {formatMoney(Number(refund.order!.grandTotal))}</p>
                </div>
              </div>

              <p className="mt-3 rounded-xl bg-background px-3 py-2 text-[13px] leading-relaxed text-muted-foreground">{refund.reason}</p>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-muted-foreground">
                <span>Requested {formatDateTime(refund.createdAt)} by {refund.requestedBy!.name}</span>
                {refund.processedBy ? <span>Handled by {refund.processedBy.name}</span> : null}
                {refund.adminNote ? <span>Note: {refund.adminNote}</span> : null}
              </div>

              {["REQUESTED", "APPROVED", "PROCESSING"].includes(refund.status) ? (
                <form action={updateRefundStatusAction} className="mt-4 flex flex-wrap items-end gap-2 border-t border-border pt-4">
                  <input type="hidden" name="refundId" value={refund.id} />
                  <input type="hidden" name="returnTo" value="/admin/refunds" />
                  <div className="min-w-[150px]">
                    <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">New status</label>
                    <select
                      name="status"
                      required
                      className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-[13px] focus:border-primary focus:outline-none"
                    >
                      <option value="APPROVED">Approve</option>
                      <option value="PROCESSING">Mark processing</option>
                      <option value="COMPLETED">Mark completed</option>
                      <option value="REJECTED">Reject</option>
                      <option value="FAILED">Mark failed</option>
                    </select>
                  </div>
                  <div className="min-w-[200px] flex-1">
                    <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Admin note</label>
                    <input
                      name="adminNote"
                      placeholder="Optional note"
                      className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-[13px] focus:border-primary focus:outline-none"
                    />
                  </div>
                  <button type="submit" className="h-9 rounded-lg bg-forest px-4 text-[13px] font-semibold text-white">
                    Save
                  </button>
                </form>
              ) : null}
            </article>
          ))
        )}
      </div>

      <div className="mt-4">
        <Pagination page={page} pageCount={pageCount} basePath="/admin/refunds" params={{ status }} />
      </div>
    </div>
  );
}
