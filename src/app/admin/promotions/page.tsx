import type { Metadata } from "next";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { Badge } from "@/components/ui/card";
import { formatMoney, formatDate, formatDateTime } from "@/lib/utils";
import { saveCouponAction, toggleCouponAction } from "@/app/admin/actions";

export const metadata: Metadata = {
  title: "Coupons",
  robots: { index: false, follow: false },
};

const field = "h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none";

export default async function AdminPromotionsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; edit?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.PROMOTIONS_MANAGE);
  const query = await searchParams;

  const [coupons, products, categories] = await Promise.all([
    db.orm.public.Coupon.where({ deletedAt: null })
      .orderBy((c) => c.createdAt.desc())
      .include("usages", (u) => u.count())
      .all(),
    db.orm.public.Product.where({ deletedAt: null, status: "ACTIVE" })
      .orderBy((p) => p.name.asc())
      .select("id", "name")
      .all(),
    db.orm.public.ProductCategory.where({ deletedAt: null })
      .orderBy((c) => c.name.asc())
      .select("id", "name")
      .all(),
  ]);

  const editing = query.edit ? coupons.find((coupon) => coupon.id === query.edit) : null;
  const now = new Date();

  return (
    <div>
      <AdminPageHeader
        eyebrow="Marketing"
        title="Coupons"
        description="Discount codes are validated server-side at quote and checkout. Usage limits and per-customer caps are enforced against recorded coupon usage."
      />
      <AdminNotice saved={query.saved} error={query.error} />

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead className="bg-background text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-3 py-3 font-semibold">Discount</th>
                  <th className="px-3 py-3 font-semibold">Used</th>
                  <th className="px-3 py-3 font-semibold">Window</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {coupons.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No coupons yet.</td>
                  </tr>
                ) : (
                  coupons.map((coupon) => {
                    const expired = coupon.endsAt ? coupon.endsAt < now : false;
                    const live = coupon.isActive && !expired;
                    return (
                      <tr key={coupon.id} className="hover:bg-background/80">
                        <td className="px-4 py-3">
                          <p className="font-mono text-[13px] font-semibold text-forest">{coupon.code}</p>
                          <p className="text-[12px] text-muted-foreground">{coupon.description ?? "—"}</p>
                        </td>
                        <td className="px-3 py-3 text-forest">
                          {coupon.type === "PERCENTAGE" ? `${Number(coupon.value)}%` : formatMoney(Number(coupon.value))}
                          <p className="text-[12px] text-muted-foreground">{coupon.scope.toLowerCase()}</p>
                        </td>
                        <td className="px-3 py-3 text-muted-foreground">
                          {coupon.usages}
                          {coupon.usageLimit ? ` / ${coupon.usageLimit}` : ""}
                        </td>
                        <td className="px-3 py-3 text-[12px] text-muted-foreground">
                          {formatDate(coupon.startsAt)}
                          {coupon.endsAt ? ` → ${formatDate(coupon.endsAt)}` : " → open"}
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone={live ? "success" : expired ? "error" : "warning"}>
                            {live ? "Active" : expired ? "Expired" : "Paused"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <a href={`/admin/promotions?edit=${coupon.id}`} className="rounded-full border border-border px-2.5 py-1 text-[12px] font-semibold text-forest hover:bg-primary/5">Edit</a>
                            <form action={toggleCouponAction}>
                              <input type="hidden" name="id" value={coupon.id} />
                              <input type="hidden" name="returnTo" value="/admin/promotions" />
                              <input type="hidden" name="isActive" value={coupon.isActive ? "false" : "true"} />
                              <button type="submit" className="rounded-full border border-border px-2.5 py-1 text-[12px] font-medium text-muted-foreground hover:text-forest">
                                {coupon.isActive ? "Pause" : "Activate"}
                              </button>
                            </form>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-display text-lg text-forest">{editing ? `Edit ${editing.code}` : "New coupon"}</h2>
          <form action={saveCouponAction} className="mt-4 space-y-3">
            {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
            <input type="hidden" name="returnTo" value="/admin/promotions" />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="code">Code</label>
                <input id="code" name="code" required defaultValue={editing?.code ?? ""} className={`${field} font-mono uppercase`} />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="type">Type</label>
                <select id="type" name="type" defaultValue={editing?.type ?? "PERCENTAGE"} className={field}>
                  <option value="PERCENTAGE">Percentage</option>
                  <option value="FIXED">Fixed amount</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="description">Description</label>
              <input id="description" name="description" defaultValue={editing?.description ?? ""} className={field} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="value">Value</label>
                <input id="value" name="value" type="number" min="0.01" step="0.01" required defaultValue={editing ? Number(editing.value) : ""} className={field} />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="scope">Scope</label>
                <select id="scope" name="scope" defaultValue={editing?.scope ?? "ORDER"} className={field}>
                  <option value="ORDER">Whole order</option>
                  <option value="PRODUCT">Product</option>
                  <option value="CATEGORY">Category</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="minOrderAmount">Min order (GHS)</label>
                <input id="minOrderAmount" name="minOrderAmount" type="number" min="0" step="0.01" defaultValue={editing?.minOrderAmount ? Number(editing.minOrderAmount) : ""} className={field} />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="maxDiscountAmount">Max discount (GHS)</label>
                <input id="maxDiscountAmount" name="maxDiscountAmount" type="number" min="0" step="0.01" defaultValue={editing?.maxDiscountAmount ? Number(editing.maxDiscountAmount) : ""} className={field} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="startsAt">Starts</label>
                <input id="startsAt" name="startsAt" type="date" required defaultValue={(editing?.startsAt ?? now).toISOString().slice(0, 10)} className={field} />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="endsAt">Ends</label>
                <input id="endsAt" name="endsAt" type="date" defaultValue={editing?.endsAt ? editing.endsAt.toISOString().slice(0, 10) : ""} className={field} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="usageLimit">Total usage limit</label>
                <input id="usageLimit" name="usageLimit" type="number" min="1" defaultValue={editing?.usageLimit ?? ""} className={field} />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="perUserLimit">Per customer</label>
                <input id="perUserLimit" name="perUserLimit" type="number" min="1" defaultValue={editing?.perUserLimit ?? 1} className={field} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="appliesToProductId">Product (scope)</label>
                <select id="appliesToProductId" name="appliesToProductId" defaultValue={editing?.appliesToProductId ?? ""} className={field}>
                  <option value="">None</option>
                  {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="appliesToCategoryId">Category (scope)</label>
                <select id="appliesToCategoryId" name="appliesToCategoryId" defaultValue={editing?.appliesToCategoryId ?? ""} className={field}>
                  <option value="">None</option>
                  {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-forest">
              <input type="checkbox" name="isActive" defaultChecked={editing ? editing.isActive : true} className="h-4 w-4 rounded border-border accent-primary" />
              Active
            </label>
            <div className="flex gap-2 pt-1">
              <button type="submit" className="h-10 rounded-full bg-forest px-5 text-sm font-semibold text-white">{editing ? "Save coupon" : "Create coupon"}</button>
              {editing ? <a href="/admin/promotions" className="inline-flex h-10 items-center rounded-full border border-border px-4 text-sm text-muted-foreground">Cancel</a> : null}
            </div>
          </form>

          {editing ? (
            <p className="mt-3 border-t border-border pt-3 text-[12px] text-muted-foreground">
              Created {formatDateTime(editing.createdAt)} · used {editing.usedCount} times.
            </p>
          ) : null}
        </section>
      </div>
    </div>
  );
}
