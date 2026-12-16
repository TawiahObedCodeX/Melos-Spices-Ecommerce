"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Loader2, Save } from "lucide-react";
import { saveProductAction } from "@/app/admin/actions";

interface CategoryOption {
  id: string;
  name: string;
}

export interface ProductFormValues {
  id?: string;
  name: string;
  slug: string;
  sku: string;
  description: string;
  shortDescription: string;
  categoryId: string;
  brand: string;
  ingredients: string;
  countryOfOrigin: string;
  netWeight: string;
  basePrice: string;
  compareAtPrice: string;
  status: string;
  isFeatured: boolean;
  isBestSeller: boolean;
  seoTitle: string;
  seoDescription: string;
  tags: string;
  images: string;
  variantName: string;
  variantSku: string;
  variantPrice: string;
  quantity: string;
  lowStockThreshold: string;
  batchNumber: string;
}

const EMPTY: ProductFormValues = {
  name: "",
  slug: "",
  sku: "",
  description: "",
  shortDescription: "",
  categoryId: "",
  brand: "Melo's Spices",
  ingredients: "",
  countryOfOrigin: "Ghana",
  netWeight: "",
  basePrice: "",
  compareAtPrice: "",
  status: "DRAFT",
  isFeatured: false,
  isBestSeller: false,
  seoTitle: "",
  seoDescription: "",
  tags: "",
  images: "",
  variantName: "Default",
  variantSku: "",
  variantPrice: "",
  quantity: "0",
  lowStockThreshold: "10",
  batchNumber: "",
};

const labelClass = "mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground";
const fieldClass =
  "h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-forest focus:border-primary focus:outline-none";

export function ProductForm({
  categories,
  initial,
  returnTo,
}: {
  categories: CategoryOption[];
  initial?: ProductFormValues;
  returnTo: string;
}) {
  const [values, setValues] = useState<ProductFormValues>({ ...EMPTY, ...initial });
  const [submitting, setSubmitting] = useState(false);

  const tagJson = useMemo(
    () => JSON.stringify(values.tags.split(",").map((tag) => tag.trim()).filter(Boolean)),
    [values.tags],
  );
  const imageJson = useMemo(
    () =>
      JSON.stringify(
        values.images
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .map((url) => ({ url, alt: values.name })),
      ),
    [values.images, values.name],
  );

  function update<K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <form
      action={saveProductAction}
      onSubmit={() => setSubmitting(true)}
      className="space-y-5"
    >
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <input type="hidden" name="returnTo" value={returnTo} />
      <input type="hidden" name="tags" value={tagJson} />
      <input type="hidden" name="images" value={imageJson} />

      <section className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="font-display text-lg text-forest">Basics</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="name">Name</label>
            <input id="name" name="name" required minLength={2} className={fieldClass} value={values.name} onChange={(e) => update("name", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="slug">Slug</label>
            <input id="slug" name="slug" className={fieldClass} placeholder="auto-generated" value={values.slug} onChange={(e) => update("slug", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="sku">Product SKU</label>
            <input id="sku" name="sku" required minLength={2} className={fieldClass} value={values.sku} onChange={(e) => update("sku", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="categoryId">Category</label>
            <select id="categoryId" name="categoryId" required className={fieldClass} value={values.categoryId} onChange={(e) => update("categoryId", e.target.value)}>
              <option value="">Choose a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="status">Status</label>
            <select id="status" name="status" className={fieldClass} value={values.status} onChange={(e) => update("status", e.target.value)}>
              <option value="DRAFT">Draft</option>
              <option value="ACTIVE">Active</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="shortDescription">Short description</label>
            <input id="shortDescription" name="shortDescription" maxLength={300} className={fieldClass} value={values.shortDescription} onChange={(e) => update("shortDescription", e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="description">Full description</label>
            <textarea id="description" name="description" required minLength={20} rows={5} className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm focus:border-primary focus:outline-none" value={values.description} onChange={(e) => update("description", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="brand">Brand</label>
            <input id="brand" name="brand" className={fieldClass} value={values.brand} onChange={(e) => update("brand", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="countryOfOrigin">Country of origin</label>
            <input id="countryOfOrigin" name="countryOfOrigin" className={fieldClass} value={values.countryOfOrigin} onChange={(e) => update("countryOfOrigin", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="netWeight">Net weight</label>
            <input id="netWeight" name="netWeight" placeholder="e.g. 100 g" className={fieldClass} value={values.netWeight} onChange={(e) => update("netWeight", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="basePrice">Base price (GHS)</label>
            <input id="basePrice" name="basePrice" type="number" min="0.01" step="0.01" required className={fieldClass} value={values.basePrice} onChange={(e) => update("basePrice", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="compareAtPrice">Compare-at price (GHS)</label>
            <input id="compareAtPrice" name="compareAtPrice" type="number" min="0" step="0.01" className={fieldClass} value={values.compareAtPrice} onChange={(e) => update("compareAtPrice", e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="ingredients">Ingredients</label>
            <textarea id="ingredients" name="ingredients" rows={2} maxLength={1000} className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm focus:border-primary focus:outline-none" value={values.ingredients} onChange={(e) => update("ingredients", e.target.value)} />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="font-display text-lg text-forest">Media & tags</h2>
        <p className="mt-0.5 text-[12px] text-muted-foreground">One image URL per line. Use paths under /images or absolute URLs.</p>
        <div className="mt-4 space-y-4">
          <div>
            <label className={labelClass} htmlFor="images">Image URLs</label>
            <textarea id="images" rows={3} className="w-full rounded-lg border border-border bg-surface px-3 py-2 font-mono text-[13px] focus:border-primary focus:outline-none" placeholder="/images/products/black-pepper.jpg" value={values.images} onChange={(e) => update("images", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="tags">Tags</label>
            <input id="tags" className={fieldClass} placeholder="pepper, single-origin, whole" value={values.tags} onChange={(e) => update("tags", e.target.value)} />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="font-display text-lg text-forest">Variant & stock</h2>
        <p className="mt-0.5 text-[12px] text-muted-foreground">This form manages the default variant. Use Inventory to adjust stock after saving.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="variantName">Variant name</label>
            <input id="variantName" name="variantName" className={fieldClass} value={values.variantName} onChange={(e) => update("variantName", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="variantSku">Variant SKU</label>
            <input id="variantSku" name="variantSku" className={fieldClass} placeholder={`${values.sku || "SKU"}-DEFAULT`} value={values.variantSku} onChange={(e) => update("variantSku", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="variantPrice">Variant price (GHS)</label>
            <input id="variantPrice" name="variantPrice" type="number" min="0.01" step="0.01" className={fieldClass} value={values.variantPrice} onChange={(e) => update("variantPrice", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="quantity">Stock on hand</label>
            <input id="quantity" name="quantity" type="number" min="0" step="1" className={fieldClass} value={values.quantity} onChange={(e) => update("quantity", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="lowStockThreshold">Low stock threshold</label>
            <input id="lowStockThreshold" name="lowStockThreshold" type="number" min="0" step="1" className={fieldClass} value={values.lowStockThreshold} onChange={(e) => update("lowStockThreshold", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="batchNumber">Batch number</label>
            <input id="batchNumber" name="batchNumber" className={fieldClass} value={values.batchNumber} onChange={(e) => update("batchNumber", e.target.value)} />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="font-display text-lg text-forest">Merchandising & SEO</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="seoTitle">SEO title</label>
            <input id="seoTitle" name="seoTitle" maxLength={70} className={fieldClass} value={values.seoTitle} onChange={(e) => update("seoTitle", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="seoDescription">SEO description</label>
            <input id="seoDescription" name="seoDescription" maxLength={170} className={fieldClass} value={values.seoDescription} onChange={(e) => update("seoDescription", e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm text-forest">
            <input type="checkbox" name="isFeatured" checked={values.isFeatured} onChange={(e) => update("isFeatured", e.target.checked)} className="h-4 w-4 rounded border-border accent-primary" />
            Feature on the home page
          </label>
          <label className="flex items-center gap-2 text-sm text-forest">
            <input type="checkbox" name="isBestSeller" checked={values.isBestSeller} onChange={(e) => update("isBestSeller", e.target.checked)} className="h-4 w-4 rounded border-border accent-primary" />
            Show in best sellers
          </label>
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={submitting} className="inline-flex h-11 items-center gap-2 rounded-full bg-forest px-6 text-sm font-semibold text-cream disabled:opacity-60">
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {values.id ? "Save product" : "Create product"}
        </button>
        <Link href="/admin/products" className="inline-flex h-11 items-center rounded-full border border-border px-5 text-sm font-semibold text-muted-foreground hover:text-forest">
          Cancel
        </Link>
      </div>
    </form>
  );
}
