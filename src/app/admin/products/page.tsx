import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Plus } from "lucide-react";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { or } from "@prisma/orm-postgres/orm-client";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { Badge } from "@/components/ui/card";
import { Pagination } from "@/components/storefront/pagination";
import { PRODUCT_STATUS_LABELS } from "@/lib/constants";
import { formatMoney } from "@/lib/utils";
import { toggleProductStatusAction } from "@/app/admin/actions";

export const metadata: Metadata = {
  title: "Products",
  robots: { index: false, follow: false },
};

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string; saved?: string; error?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.PRODUCTS_MANAGE);
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const pageSize = 20;
  const status = ["DRAFT", "ACTIVE", "ARCHIVED"].includes(query.status ?? "") ? query.status : undefined;
  const q = (query.q ?? "").trim();

  const pattern = `%${q}%`;
  let collection = db.orm.public.Product.where({ deletedAt: null });
  if (status) {
    collection = collection.where({ status: status as never });
  }
  if (q) {
    collection = collection.where((p) => or(p.name.ilike(pattern), p.sku.ilike(pattern)));
  }

  const [products, totalAggregate] = await Promise.all([
    collection
      .orderBy((p) => p.createdAt.desc())
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .include("category", (c) => c.select("name"))
      .include("images", (i) => i.where({ isPrimary: true }).limit(1))
      .include("variants", (v) => v.include("inventory", (i) => i.select("quantity")))
      .all(),
    collection.aggregate((a) => ({ count: a.count() })),
  ]);
  const total = totalAggregate.count;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <AdminPageHeader
        eyebrow="Catalogue"
        title="Products"
        description="Create, edit and archive products. Stock changes made here feed the same inventory records used at checkout."
        actions={
          <Link href="/admin/products/new" className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-[13px] font-semibold text-white">
            <Plus className="h-4 w-4" /> New product
          </Link>
        }
      />
      <AdminNotice saved={query.saved} error={query.error} />

      <form className="mb-4 flex flex-wrap gap-2" action="/admin/products">
        <input name="q" defaultValue={q} placeholder="Search name or SKU" className="h-10 min-w-[220px] flex-1 rounded-xl border border-border bg-surface px-3.5 text-sm focus:border-primary focus:outline-none" />
        <select name="status" defaultValue={status ?? ""} className="h-10 rounded-xl border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none">
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </select>
        <button type="submit" className="h-10 rounded-xl bg-forest px-4 text-sm font-semibold text-white">Filter</button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-[13px]">
            <thead className="bg-background text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-3 py-3 font-semibold">Category</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-3 py-3 font-semibold">Stock</th>
                <th className="px-3 py-3 font-semibold">Sold</th>
                <th className="px-3 py-3 text-right font-semibold">Price</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">No products match this filter.</td>
                </tr>
              ) : (
                products.map((product) => {
                  const stock = product.variants.reduce((sum, variant) => sum + (variant.inventory?.quantity ?? 0), 0);
                  return (
                    <tr key={product.id} className="hover:bg-background/80">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative h-11 w-10 shrink-0 overflow-hidden rounded-md bg-sand">
                            {product.images[0] ? <Image src={product.images[0].url} alt={product.name} fill sizes="40px" className="object-cover" /> : null}
                          </div>
                          <div className="min-w-0">
                            <Link href={`/admin/products/${product.id}`} className="block truncate font-medium text-forest hover:underline">{product.name}</Link>
                            <p className="text-[12px] text-muted-foreground">{product.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">{product.category!.name}</td>
                      <td className="px-3 py-3">
                        <Badge tone={product.status === "ACTIVE" ? "success" : product.status === "ARCHIVED" ? "error" : "warning"}>
                          {PRODUCT_STATUS_LABELS[product.status] ?? product.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-3">
                        <span className={stock <= 0 ? "font-semibold text-error" : stock < 10 ? "font-semibold text-primary" : "text-forest"}>{stock}</span>
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">{product.soldCount}</td>
                      <td className="px-3 py-3 text-right font-semibold text-forest">{formatMoney(Number(product.basePrice))}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link href={`/admin/products/${product.id}`} className="rounded-full border border-border px-2.5 py-1 text-[12px] font-semibold text-forest hover:bg-primary/5">Edit</Link>
                          <form action={toggleProductStatusAction}>
                            <input type="hidden" name="id" value={product.id} />
                            <input type="hidden" name="returnTo" value="/admin/products" />
                            <input type="hidden" name="status" value={product.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE"} />
                            <button type="submit" className="rounded-full border border-border px-2.5 py-1 text-[12px] font-medium text-muted-foreground hover:text-forest">
                              {product.status === "ACTIVE" ? "Archive" : "Activate"}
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

      <div className="mt-4">
        <Pagination page={page} pageCount={pageCount} basePath="/admin/products" params={{ q: q || undefined, status }} />
      </div>
    </div>
  );
}
