import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { ProductForm } from "@/components/admin/product-form";

export const metadata: Metadata = {
  title: "New product",
  robots: { index: false, follow: false },
};

export default async function NewProductPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.PRODUCTS_MANAGE);
  const query = await searchParams;
  const categories = await db.orm.public.ProductCategory.where({ deletedAt: null })
    .orderBy((c) => c.name.asc())
    .select("id", "name")
    .all();

  return (
    <div>
      <Link href="/admin/products" className="mb-3 inline-flex items-center gap-1 text-[13px] font-medium text-muted-foreground hover:text-forest">
        <ArrowLeft className="h-3.5 w-3.5" /> All products
      </Link>
      <AdminPageHeader eyebrow="Catalogue" title="New product" description="Add a product with its default variant and opening stock." />
      <AdminNotice error={query.error} />
      <ProductForm categories={categories} returnTo="/admin/products/new" />
    </div>
  );
}
