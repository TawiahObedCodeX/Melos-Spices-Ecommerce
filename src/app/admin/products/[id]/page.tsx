import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { ProductForm } from "@/components/admin/product-form";

export const metadata: Metadata = {
  title: "Edit product",
  robots: { index: false, follow: false },
};

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.PRODUCTS_MANAGE);
  const [{ id }, query] = await Promise.all([params, searchParams]);

  const [product, categories] = await Promise.all([
    db.orm.public.Product.whereUnique({ id })
      .include("images", (i) => i.orderBy((x) => x.position.asc()))
      .include("tags")
      .include("variants", (v) =>
        v.orderBy([(x) => x.isDefault.desc(), (x) => x.createdAt.asc()]).include("inventory"),
      )
      .first(),
    db.orm.public.ProductCategory.where({ deletedAt: null })
      .orderBy((c) => c.name.asc())
      .select("id", "name")
      .all(),
  ]);
  if (!product || product.deletedAt) notFound();

  const variant = product.variants[0];

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Link href="/admin/products" className="inline-flex items-center gap-1 text-[12px] font-medium text-stone hover:text-forest">
          <ArrowLeft className="h-3.5 w-3.5" /> All products
        </Link>
        <Link href={`/product/${product.slug}`} className="text-[12px] font-medium text-clay hover:underline">
          View on storefront →
        </Link>
      </div>
      <AdminPageHeader eyebrow="Catalogue" title={product.name} description={`SKU ${product.sku} · updated ${product.updatedAt.toISOString().slice(0, 10)}`} />
      <AdminNotice saved={query.saved} error={query.error} />
      <ProductForm
        categories={categories}
        returnTo={`/admin/products/${product.id}`}
        initial={{
          id: product.id,
          name: product.name,
          slug: product.slug,
          sku: product.sku,
          description: product.description,
          shortDescription: product.shortDescription ?? "",
          categoryId: product.categoryId,
          brand: product.brand,
          ingredients: product.ingredients ?? "",
          countryOfOrigin: product.countryOfOrigin,
          netWeight: product.netWeight ?? "",
          basePrice: Number(product.basePrice).toFixed(2),
          compareAtPrice: product.compareAtPrice ? Number(product.compareAtPrice).toFixed(2) : "",
          status: product.status,
          isFeatured: product.isFeatured,
          isBestSeller: product.isBestSeller,
          seoTitle: product.seoTitle ?? "",
          seoDescription: product.seoDescription ?? "",
          tags: product.tags.map((tag) => tag.name).join(", "),
          images: product.images.map((image) => image.url).join("\n"),
          variantName: variant?.name ?? "Default",
          variantSku: variant?.sku ?? "",
          variantPrice: variant ? Number(variant.price).toFixed(2) : "",
          quantity: String(variant?.inventory?.quantity ?? 0),
          lowStockThreshold: String(variant?.inventory?.lowStockThreshold ?? 10),
          batchNumber: variant?.inventory?.batchNumber ?? "",
        }}
      />
    </div>
  );
}
