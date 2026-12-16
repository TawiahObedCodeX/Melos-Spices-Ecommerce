"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { SORT_OPTIONS } from "@/lib/constants";
import { cn } from "@/lib/utils";

function tagHref(slug: string, params: Record<string, string | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value && key !== "tag" && key !== "page") search.set(key, value);
  }
  search.set("tag", slug);
  return `/shop?${search.toString()}`;
}

export function ShopFilters({
  categories,
  tags,
  params,
  priceBounds,
}: {
  categories: Array<{ id: string; name: string; slug: string; _count: { products: number } }>;
  tags: Array<{ name: string; slug: string; count: number }>;
  params: Record<string, string | undefined>;
  priceBounds: { min: number; max: number };
}) {
  const [open, setOpen] = useState(false);

  return (
    <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start lg:space-y-6">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="shop-filter-panel"
        className="flex w-full items-center justify-between rounded-2xl border border-border bg-surface px-5 py-3.5 text-sm font-semibold text-forest shadow-soft lg:hidden"
      >
        <span className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4" /> Filters & sort
        </span>
        <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      <div id="shop-filter-panel" className={cn("space-y-6", open ? "block" : "hidden", "lg:block")}>
        <form action="/shop" method="get" className="space-y-5 rounded-2xl border border-border bg-surface p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 text-sm font-semibold text-forest">
              <SlidersHorizontal className="h-4 w-4" /> Filters
            </p>
            <Link href="/shop" className="text-[12px] font-medium text-primary hover:underline">
              Clear all
            </Link>
          </div>

          {params.q ? <input type="hidden" name="q" value={params.q} /> : null}

          <div>
            <label htmlFor="filter-category" className="mb-1.5 block text-[13px] font-medium text-forest">
              Category
            </label>
            <select
              id="filter-category"
              name="category"
              defaultValue={params.category ?? ""}
              className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-[13px] text-forest focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10"
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.slug}>
                  {category.name} ({category._count.products})
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="mb-1.5 text-[13px] font-medium text-forest">Price (GHS)</p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                name="minPrice"
                min={0}
                max={priceBounds.max}
                defaultValue={params.minPrice}
                placeholder={String(priceBounds.min)}
                aria-label="Minimum price"
                className="h-10 w-full min-w-0 rounded-xl border border-border bg-surface px-3 text-[13px] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10"
              />
              <span className="text-muted-foreground">–</span>
              <input
                type="number"
                name="maxPrice"
                min={0}
                max={priceBounds.max}
                defaultValue={params.maxPrice}
                placeholder={String(priceBounds.max)}
                aria-label="Maximum price"
                className="h-10 w-full min-w-0 rounded-xl border border-border bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="filter-sort" className="mb-1.5 block text-[13px] font-medium text-forest">
              Sort by
            </label>
            <select
              id="filter-sort"
              name="sort"
              defaultValue={params.sort ?? "newest"}
              className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-[13px] text-forest focus:border-primary focus:outline-none"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <input type="checkbox" name="offers" value="1" defaultChecked={params.offers === "1"} className="h-4 w-4 rounded accent-primary" />
              On offer
            </label>
            <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <input type="checkbox" name="bestSeller" value="1" defaultChecked={params.bestSeller === "1"} className="h-4 w-4 rounded accent-primary" />
              Best sellers
            </label>
          </div>

          <button type="submit" className="h-10 w-full rounded-full bg-primary text-[13px] font-semibold text-white shadow-soft transition-colors hover:bg-primary-700">
            Apply filters
          </button>
        </form>

        {tags.length > 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Browse by note</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {tags.slice(0, 20).map((tag) => (
                <Link
                  key={tag.slug}
                  href={tagHref(tag.slug, params)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors",
                    params.tag === tag.slug
                      ? "border-primary bg-primary text-white"
                      : "border-border bg-background text-muted-foreground hover:border-primary/30 hover:text-primary",
                  )}
                >
                  {tag.name}
                </Link>
              ))}
            </div>
            {params.tag ? (
              <Link
                href={`/shop${params.q ? `?q=${encodeURIComponent(params.q)}` : ""}`}
                className="mt-3 inline-block text-[12px] font-medium text-primary hover:underline"
              >
                Clear tag
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
