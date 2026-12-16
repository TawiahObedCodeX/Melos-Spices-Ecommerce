import Link from "next/link";
import Image from "next/image";
import { ProductCard } from "@/components/storefront/product-card";
import { Pagination } from "@/components/storefront/pagination";
import { SortForm } from "@/components/storefront/sort-form";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";
import { EmptyState } from "@/components/ui/card";
import type { ProductCardData } from "@/lib/catalogue";

export function CollectionPage({
  eyebrow,
  title,
  description,
  products,
  total,
  page,
  pageCount,
  basePath,
  sort = "newest",
  params = {},
  emptyTitle = "Nothing here yet",
  emptyDescription = "Try a different filter or browse the full collection.",
  imageUrl,
}: {
  eyebrow: string;
  title: string;
  description: string;
  products: ProductCardData[];
  total: number;
  page: number;
  pageCount: number;
  basePath: string;
  sort?: string;
  params?: Record<string, string | undefined>;
  emptyTitle?: string;
  emptyDescription?: string;
  imageUrl?: string | null;
}) {
  return (
    <div className="container py-8 lg:py-12">
      <Breadcrumbs items={[{ label: title }]} />

      {imageUrl ? (
        <div className="relative mt-5 min-h-[260px] overflow-hidden rounded-[2rem] border border-border bg-sand shadow-soft sm:min-h-[340px]">
          <Image src={imageUrl} alt={title} fill sizes="100vw" className="object-cover" priority />
          <div className="absolute inset-0 bg-gradient-to-r from-background/95 via-background/75 to-background/10" />
          <div className="relative z-10 flex min-h-[260px] max-w-2xl flex-col justify-end p-7 sm:min-h-[340px] sm:p-10 lg:p-12">
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="mt-3 font-display text-display-md text-forest">{title}</h1>
            <p className="mt-3 max-w-xl text-[15px] leading-7 text-muted-foreground">{description}</p>
          </div>
        </div>
      ) : (
        <div className="relative mt-5 overflow-hidden rounded-[2rem] border border-border bg-surface px-6 py-8 shadow-soft sm:px-10 sm:py-10">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/5 blur-2xl" />
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="mt-3 font-display text-display-md text-forest">{title}</h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-7 text-muted-foreground">{description}</p>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-soft sm:px-5">
        <p className="text-[12px] text-muted-foreground">
          Showing <span className="font-semibold text-forest">{total}</span> product{total === 1 ? "" : "s"}
        </p>
        <SortForm value={sort} basePath={basePath} params={params} />
      </div>

      <div className="mt-6">
        {products.length === 0 ? (
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
            action={
              <Link href="/shop" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-700">
                Browse everything
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 2xl:grid-cols-5">
            {products.map((product, index) => (
              <div key={product.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(index, 9) * 45}ms` }}>
                <ProductCard product={product} priority={index < 4} />
              </div>
            ))}
          </div>
        )}
      </div>

      <Pagination page={page} pageCount={pageCount} basePath={basePath} params={{ ...params, sort }} />
    </div>
  );
}
