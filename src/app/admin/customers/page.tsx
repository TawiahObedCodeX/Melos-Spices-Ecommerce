import type { Metadata } from "next";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { or } from "@prisma/orm-postgres/orm-client";
import { AdminPageHeader } from "@/components/admin/admin-page";
import { Badge, Stat } from "@/components/ui/card";
import { Pagination } from "@/components/storefront/pagination";
import { formatMoney, formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Customers",
  robots: { index: false, follow: false },
};

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.CUSTOMERS_VIEW);
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const pageSize = 20;
  const q = (query.q ?? "").trim();

  const pattern = `%${q}%`;
  let collection = db.orm.public.User.where({ deletedAt: null }).where((u) =>
    u.role.some((r) => r.name.eq("CUSTOMER")),
  );
  if (q) {
    collection = collection.where((u) =>
      or(u.name.ilike(pattern), u.email.ilike(pattern), u.phone.ilike(pattern)),
    );
  }

  const [customers, totalAggregate, spend] = await Promise.all([
    collection
      .orderBy((u) => u.createdAt.desc())
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .include("orders", (o) => o.count())
      .include("reviews", (r) => r.count())
      .include("profile", (p) => p.select("marketingOptIn"))
      .all(),
    collection.aggregate((a) => ({ count: a.count() })),
    db.orm.public.Order.where({ paymentStatus: "SUCCEEDED" })
      .groupBy("userId")
      .aggregate((a) => ({ grandTotal: a.sum("grandTotal") })),
  ]);
  const total = totalAggregate.count;
  const spendMap = new Map(spend.map((row) => [row.userId, Number(row.grandTotal ?? 0)]));
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <AdminPageHeader
        eyebrow="People"
        title="Customers"
        description="Registered customer accounts with their order counts and lifetime paid value, computed from real orders."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Customers" value={total} hint="Accounts with the customer role" />
        <Stat label="Marketing opt-in" value={customers.filter((entry) => entry.profile?.marketingOptIn).length} hint="On this page" tone="gold" />
        <Stat label="Verified emails" value={customers.filter((entry) => entry.emailVerifiedAt).length} hint="On this page" tone="clay" />
      </div>

      <form className="mb-4 flex flex-wrap gap-2" action="/admin/customers">
        <input name="q" defaultValue={q} placeholder="Search name, email or phone" className="h-10 min-w-[240px] flex-1 rounded-xl border border-border bg-surface px-3.5 text-sm focus:border-primary focus:outline-none" />
        <button type="submit" className="h-10 rounded-xl bg-forest px-4 text-sm font-semibold text-white">Search</button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="bg-background text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-3 py-3 font-semibold">Joined</th>
                <th className="px-3 py-3 font-semibold">Orders</th>
                <th className="px-3 py-3 font-semibold">Lifetime paid</th>
                <th className="px-3 py-3 font-semibold">Email</th>
                <th className="px-3 py-3 font-semibold">Marketing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No customers match this search.</td>
                </tr>
              ) : (
                customers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-background/80">
                    <td className="px-4 py-3">
                      <p className="font-medium text-forest">{customer.name}</p>
                      <p className="text-[12px] text-muted-foreground">{customer.email}</p>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{formatDate(customer.createdAt)}</td>
                    <td className="px-3 py-3 text-muted-foreground">{customer.orders}</td>
                    <td className="px-3 py-3 font-semibold text-forest">{formatMoney(spendMap.get(customer.id) ?? 0)}</td>
                    <td className="px-3 py-3">
                      <Badge tone={customer.emailVerifiedAt ? "success" : "warning"}>
                        {customer.emailVerifiedAt ? "Verified" : "Unverified"}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{customer.profile?.marketingOptIn ? "Opted in" : "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4">
        <Pagination page={page} pageCount={pageCount} basePath="/admin/customers" params={{ q: q || undefined }} />
      </div>
    </div>
  );
}
