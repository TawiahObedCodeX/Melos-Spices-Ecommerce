import type { Metadata } from "next";
import Link from "next/link";
import { computePriceBounds, listProducts, getCategories, getFacets } from "@/lib/catalogue";
import { ProductCard } from "@/components/storefront/product-card";
import { ShopFilters } from "@/components/storefront/shop-filters";
import { Pagination } from "@/components/storefront/pagination";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";
import { EmptyState } from "@/components/ui/card";
import { SORT_OPTIONS } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Shop all spices",
  description:
    "Browse every Melo's Spices product: whole spices, ground spices, small-batch blends, herbs, collection tools and gift sets.",
  alternates: { canonical: "/shop" },
};

interface SearchParams {
  q?: string;
  category?: string;
  tag?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
  offers?: string;
  bestSeller?: string;
  page?: string;
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const [categories, facets, result] = await Promise.all([
    getCategories(),
    getFacets(),
    listProducts({
      q: params.q,
      category: params.category,
      tag: params.tag,
      minPrice: params.minPrice ? Number(params.minPrice) : undefined,
      maxPrice: params.maxPrice ? Number(params.maxPrice) : undefined,
      sort: params.sort,
      offers: params.offers === "1",
      bestSeller: params.bestSeller === "1",
      page,
    }),
  ]);

  const priceBounds = computePriceBounds(facets.minPrice, facets.maxPrice);
  const shownParams = {
    q: params.q,
    category: params.category,
    tag: params.tag,
    minPrice: params.minPrice,
    maxPrice: params.maxPrice,
    sort: params.sort,
    offers: params.offers,
    bestSeller: params.bestSeller,
  };

  return (
    <div className="container py-8 lg:py-12">
      <Breadcrumbs items={[{ label: "Shop" }]} />

      <div className="mt-5 flex flex-col gap-4 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="eyebrow">The collection</p>
          <h1 className="mt-3 font-display text-display-md text-forest">
            {params.q ? `Results for “${params.q}”` : params.category ? categories.find((c) => c.slug === params.category)?.name ?? "Shop" : "Explore our collection"}
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-7 text-muted-foreground">
            {result.total} product{result.total === 1 ? "" : "s"}
            {params.category ? " in this category" : ""}. Carefully selected spices and seasonings, made for everyday magic.
          </p>
        </div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {SORT_OPTIONS.find((option) => option.value === (params.sort ?? "newest"))?.label}
        </p>
      </div>

      <div className="mt-7 grid gap-8 lg:grid-cols-[250px_1fr]">
        <ShopFilters categories={categories} tags={facets.tags} params={shownParams} priceBounds={priceBounds} />

        <div>
          {result.products.length === 0 ? (
            <EmptyState
              title="Nothing on this collection yet"
              description="Try a broader search, remove a filter, or browse all of our spices."
              action={
                <Link href="/shop" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-700">
                  Browse everything
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-x-4 gap-y-9 sm:grid-cols-2 xl:grid-cols-3 xl:gap-x-6">
              {result.products.map((product, index) => (
                <ProductCard key={product.id} product={product} priority={index < 3} />
              ))}
            </div>
          )}

          <Pagination page={result.page} pageCount={result.pageCount} basePath="/shop" params={shownParams} />
        </div>
      </div>
    </div>
  );
}
