import type { Metadata } from "next";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { Badge } from "@/components/ui/card";
import { saveCategoryAction } from "@/app/admin/actions";

export const metadata: Metadata = {
  title: "Categories",
  robots: { index: false, follow: false },
};

const field = "h-10 w-full rounded-lg border border-line bg-surface px-3 text-[13px] focus:border-forest focus:outline-none";

export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; edit?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.CATEGORIES_MANAGE);
  const query = await searchParams;
  const categories = await db.productCategory.findMany({
    where: { deletedAt: null },
    orderBy: [{ position: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  const editing = query.edit ? categories.find((category) => category.id === query.edit) : null;

  return (
    <div>
      <AdminPageHeader
        eyebrow="Catalogue"
        title="Categories"
        description="The shelves customers browse. Position controls display order; inactive categories stay hidden from the storefront."
      />
      <AdminNotice saved={query.saved} error={query.error} />

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[520px] text-left text-[12px]">
            <thead className="bg-cream/60 text-[10px] uppercase tracking-[0.12em] text-stone">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-3 py-3 font-semibold">Slug</th>
                <th className="px-3 py-3 font-semibold">Products</th>
                <th className="px-3 py-3 font-semibold">Order</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {categories.map((category) => (
                <tr key={category.id} className="hover:bg-cream/40">
                  <td className="px-4 py-3 font-medium text-ink">{category.name}</td>
                  <td className="px-3 py-3 font-mono text-[11px] text-stone">{category.slug}</td>
                  <td className="px-3 py-3 text-stone">{category._count.products}</td>
                  <td className="px-3 py-3 text-stone">{category.position}</td>
                  <td className="px-3 py-3">
                    <Badge tone={category.isActive ? "success" : "warning"}>{category.isActive ? "Active" : "Hidden"}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <a href={`/admin/categories?edit=${category.id}`} className="rounded-full border border-forest/20 px-2.5 py-1 text-[11px] font-semibold text-forest hover:bg-forest/5">Edit</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="font-display text-lg text-forest">{editing ? `Edit ${editing.name}` : "New category"}</h2>
          <form action={saveCategoryAction} className="mt-4 space-y-3">
            {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
            <input type="hidden" name="returnTo" value="/admin/categories" />
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone" htmlFor="name">Name</label>
              <input id="name" name="name" required defaultValue={editing?.name ?? ""} className={field} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone" htmlFor="slug">Slug</label>
              <input id="slug" name="slug" defaultValue={editing?.slug ?? ""} placeholder="auto-generated" className={field} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone" htmlFor="description">Description</label>
              <textarea id="description" name="description" rows={3} defaultValue={editing?.description ?? ""} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] focus:border-forest focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone" htmlFor="imageUrl">Image URL</label>
              <input id="imageUrl" name="imageUrl" defaultValue={editing?.imageUrl ?? ""} className={field} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone" htmlFor="position">Position</label>
                <input id="position" name="position" type="number" min="0" defaultValue={editing?.position ?? 0} className={field} />
              </div>
              <label className="mt-6 flex items-center gap-2 text-[13px] text-ink">
                <input type="checkbox" name="isActive" defaultChecked={editing ? editing.isActive : true} className="h-4 w-4 rounded border-line accent-forest" />
                Active
              </label>
            </div>
            <div className="flex gap-2 pt-1">
              <button type="submit" className="h-10 rounded-full bg-forest px-5 text-[13px] font-semibold text-cream">{editing ? "Save category" : "Create category"}</button>
              {editing ? <a href="/admin/categories" className="inline-flex h-10 items-center rounded-full border border-line px-4 text-[13px] text-stone">Cancel</a> : null}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
