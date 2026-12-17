import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffPage, userHasPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { or } from "@prisma/orm-postgres/orm-client";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { Badge, Stat } from "@/components/ui/card";
import { Pagination } from "@/components/storefront/pagination";
import { formatDateTime } from "@/lib/utils";
import { adjustInventoryAction } from "@/app/admin/actions";

export const metadata: Metadata = {
  title: "Inventory",
  robots: { index: false, follow: false },
};

const field = "h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-[13px] focus:border-primary focus:outline-none";

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; low?: string; status?: string; page?: string; saved?: string; error?: string }>;
}) {
  const user = await requireStaffPage(PERMISSIONS.INVENTORY_VIEW);
  const canManage = userHasPermission(user, PERMISSIONS.INVENTORY_MANAGE);
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const pageSize = 20;
  const q = (query.q ?? "").trim();
  const status = (query.status ?? (query.low === "1" ? "LOW" : "")).toUpperCase();
  const lowOnly = status === "LOW" || status === "OUT";

  const pattern = `%${q}%`;
  let collection = db.orm.public.Inventory.where({});
  if (q) {
    collection = collection.where((i) =>
      i.variant.some((v) => or(v.sku.ilike(pattern), v.product.some((p) => p.name.ilike(pattern)))),
    );
  }
  if (status === "OUT") {
    collection = collection.where((i) => i.quantity.lte(0));
  } else if (status === "LOW") {
    collection = collection.where((i) => i.quantity.lte(i.lowStockThreshold));
  } else if (lowOnly) {
    collection = collection.where((i) => i.quantity.lte(i.lowStockThreshold));
  }

  const [rows, totalAggregate, totals, recentTxns, lowStockAggregate] = await Promise.all([
    collection
      .orderBy((i) => i.quantity.asc())
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .include("variant", (v) => v.include("product", (p) => p.select("name", "slug")))
      .all(),
    collection.aggregate((a) => ({ count: a.count() })),
    db.orm.public.Inventory.aggregate((a) => ({
      quantity: a.sum("quantity"),
      reserved: a.sum("reserved"),
      count: a.count(),
    })),
    db.orm.public.InventoryTransaction.orderBy((t) => t.createdAt.desc())
      .limit(12)
      .include("inventory", (inv) =>
        inv.include("variant", (v) => v.include("product", (p) => p.select("name"))),
      )
      .include("createdBy", (u) => u.select("name"))
      .all(),
    db.orm.public.Inventory.where((i) => i.quantity.lte(i.lowStockThreshold)).aggregate((a) => ({
      count: a.count(),
    })),
  ]);
  const total = totalAggregate.count;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <AdminPageHeader
        eyebrow="Catalogue"
        title="Inventory"
        description="Live stock, reserved units and movement history. Every adjustment is written to an immutable transaction record with your name attached."
      />
      <AdminNotice saved={query.saved} error={query.error} />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Units on hand" value={totals.quantity ?? 0} hint={`${totals.count} tracked variants`} />
        <Stat label="Reserved" value={totals.reserved ?? 0} hint="Held against open orders" tone="gold" />
        <Stat label="Available" value={(totals.quantity ?? 0) - (totals.reserved ?? 0)} hint="On hand minus reserved" />
        <Stat label="Low stock" value={lowStockAggregate.count} hint="At or below threshold" tone="clay" />
      </div>

      <form className="mb-4 flex flex-wrap gap-2" action="/admin/inventory">
        <input name="q" defaultValue={q} placeholder="Search product or variant SKU" className="h-10 min-w-[240px] flex-1 rounded-xl border border-border bg-surface px-3.5 text-sm focus:border-primary focus:outline-none" />
        <select name="status" defaultValue={status} className="h-10 rounded-xl border border-border bg-surface px-3 text-[13px] text-muted-foreground focus:border-primary focus:outline-none">
          <option value="">All stock levels</option>
          <option value="LOW">Low / at threshold</option>
          <option value="OUT">Out of stock</option>
        </select>
        <button type="submit" className="h-10 rounded-xl bg-forest px-4 text-sm font-semibold text-white">Filter</button>
      </form>

      <div className="space-y-3">
        {rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border bg-surface px-5 py-10 text-center text-sm text-muted-foreground">No inventory rows match this filter.</p>
        ) : (
          rows.map((row) => {
            const available = row.quantity - row.reserved;
            return (
              <article key={row.id} className="rounded-2xl border border-border bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link href={`/product/${row.variant!.product!.slug}`} className="text-sm font-semibold text-forest hover:underline">
                      {row.variant!.product!.name}
                    </Link>
                    <p className="text-[12px] text-muted-foreground">
                      {row.variant!.name} · {row.variant!.sku}
                      {row.batchNumber ? ` · batch ${row.batchNumber}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={row.quantity <= 0 ? "error" : row.quantity <= row.lowStockThreshold ? "warning" : "success"}>
                      {row.quantity} on hand
                    </Badge>
                    {row.reserved > 0 ? <Badge tone="gold">{row.reserved} reserved</Badge> : null}
                    <span className="text-[12px] text-muted-foreground">{available} available</span>
                  </div>
                </div>

                {canManage ? (
                  <form action={adjustInventoryAction} className="mt-3 flex flex-wrap items-end gap-2 border-t border-border pt-3">
                    <input type="hidden" name="variantId" value={row.variantId} />
                    <input type="hidden" name="returnTo" value="/admin/inventory" />
                    <div className="min-w-[110px]">
                      <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Type</label>
                      <select name="mode" className={field} defaultValue="RESTOCK">
                        <option value="RESTOCK">Restock</option>
                        <option value="ADJUSTMENT">Adjustment</option>
                        <option value="RETURN">Return</option>
                      </select>
                    </div>
                    <div className="w-[110px]">
                      <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Qty (+/-)</label>
                      <input name="quantity" type="number" step="1" required placeholder="20" className={field} />
                    </div>
                    <div className="min-w-[180px] flex-1">
                      <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Note</label>
                      <input name="note" required placeholder="Supplier delivery #..." className={field} />
                    </div>
                    <div className="w-[130px]">
                      <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Batch</label>
                      <input name="batchNumber" defaultValue={row.batchNumber ?? ""} className={field} />
                    </div>
                    <button type="submit" className="h-9 rounded-lg bg-forest px-4 text-[13px] font-semibold text-white">Adjust</button>
                  </form>
                ) : null}
              </article>
            );
          })
        )}
      </div>

      <div className="mt-4">
        <Pagination page={page} pageCount={pageCount} basePath="/admin/inventory" params={{ q: q || undefined, low: lowOnly ? "1" : undefined }} />
      </div>

      <section className="mt-8 overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="border-b border-border px-5 py-3.5">
          <h2 className="font-display text-lg text-forest">Recent movements</h2>
        </div>
        <ul className="divide-y divide-border">
          {recentTxns.length === 0 ? (
            <li className="px-5 py-6 text-center text-sm text-muted-foreground">No stock movements recorded yet.</li>
          ) : (
            recentTxns.map((txn) => (
              <li key={txn.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[13px]">
                <div>
                  <p className="font-medium text-forest">
                    {txn.inventory!.variant!.product!.name} · {txn.inventory!.variant!.name}
                  </p>
                  <p className="text-[12px] text-muted-foreground">
                    {txn.type} · {txn.note ?? "No note"}
                    {txn.createdBy ? ` · ${txn.createdBy.name}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`font-semibold ${txn.quantity >= 0 ? "text-success" : "text-error"}`}>
                    {txn.quantity >= 0 ? "+" : ""}{txn.quantity}
                  </p>
                  <p className="text-[12px] text-muted-foreground">{formatDateTime(txn.createdAt)}</p>
                </div>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
