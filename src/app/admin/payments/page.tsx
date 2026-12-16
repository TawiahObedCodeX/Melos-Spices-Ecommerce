import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader } from "@/components/admin/admin-page";
import { Badge, Stat } from "@/components/ui/card";
import { Pagination } from "@/components/storefront/pagination";
import { PAYMENT_STATUS_LABELS } from "@/lib/constants";
import { formatMoney, formatDateTime } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Payments",
  robots: { index: false, follow: false },
};

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.PAYMENTS_VIEW);
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const pageSize = 20;
  const status = query.status && PAYMENT_STATUS_LABELS[query.status] ? query.status : undefined;

  const collection = status
    ? db.orm.public.Payment.where({ status: status as never })
    : db.orm.public.Payment;
  const [payments, totalAggregate, succeeded, failedAggregate] = await Promise.all([
    collection
      .orderBy((p) => p.createdAt.desc())
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .include("order", (o) => o.select("id", "orderNumber", "customerName"))
      .all(),
    collection.aggregate((a) => ({ count: a.count() })),
    db.orm.public.Payment.where({ status: "SUCCEEDED" }).aggregate((a) => ({
      amount: a.sum("amount"),
      count: a.count(),
    })),
    db.orm.public.Payment.where({ status: "FAILED" }).aggregate((a) => ({ count: a.count() })),
  ]);
  const total = totalAggregate.count;
  const failed = failedAggregate.count;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <AdminPageHeader
        eyebrow="Commerce"
        title="Payments"
        description="Every Paystack initialisation and verification attempt recorded by the server. No payment is ever marked succeeded without server-side verification."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Collected" value={formatMoney(Number(succeeded.amount ?? 0))} hint={`${succeeded.count} successful payments`} />
        <Stat label="Failed attempts" value={failed} hint="Declined or abandoned" tone="clay" />
        <Stat label="All attempts" value={total} hint="Filtered view" tone="gold" />
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        <Link href="/admin/payments" className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${!status ? "bg-forest text-white" : "border border-border bg-surface text-muted-foreground hover:text-forest"}`}>
          All
        </Link>
        {Object.entries(PAYMENT_STATUS_LABELS).map(([key, label]) => (
          <Link
            key={key}
            href={`/admin/payments?status=${key}`}
            className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${status === key ? "bg-forest text-white" : "border border-border bg-surface text-muted-foreground hover:text-forest"}`}
          >
            {label}
          </Link>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="bg-background text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Reference</th>
                <th className="px-3 py-3 font-semibold">Order</th>
                <th className="px-3 py-3 font-semibold">Provider</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-3 py-3 font-semibold">Created</th>
                <th className="px-4 py-3 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No payment attempts match this filter.</td>
                </tr>
              ) : (
                payments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-background/80">
                    <td className="px-4 py-3">
                      <p className="font-mono text-[12px] text-forest">{payment.reference}</p>
                      {payment.channel ? <p className="text-[12px] text-muted-foreground">{payment.channel}</p> : null}
                    </td>
                    <td className="px-3 py-3">
                      <Link href={`/admin/orders/${payment.order!.id}`} className="font-mono text-[12px] font-semibold text-forest hover:underline">
                        {payment.order!.orderNumber}
                      </Link>
                      <p className="text-[12px] text-muted-foreground">{payment.order!.customerName}</p>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{payment.provider}</td>
                    <td className="px-3 py-3">
                      <Badge tone={payment.status === "SUCCEEDED" ? "success" : payment.status === "FAILED" ? "error" : "warning"}>
                        {PAYMENT_STATUS_LABELS[payment.status] ?? payment.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{formatDateTime(payment.createdAt)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-forest">{formatMoney(Number(payment.amount))}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4">
        <Pagination page={page} pageCount={pageCount} basePath="/admin/payments" params={{ status }} />
      </div>
    </div>
  );
}
