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
  emptyDescription = "Try a different filter or browse the full pantry.",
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
        <div className="relative mt-5 min-h-[220px] overflow-hidden rounded-3xl bg-forest sm:min-h-[280px]">
          <Image src={imageUrl} alt={title} fill sizes="100vw" className="object-cover opacity-55" priority />
          <div className="relative z-10 flex min-h-[220px] max-w-2xl flex-col justify-end p-6 text-cream sm:min-h-[280px] sm:p-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">{eyebrow}</p>
            <h1 className="mt-2 font-display text-[34px] leading-tight sm:text-[44px]">{title}</h1>
            <p className="mt-2 max-w-xl text-sm leading-7 text-cream/75">{description}</p>
          </div>
        </div>
      ) : (
        <div className="mt-5 border-b border-line pb-7">
          <p className="label-caps">{eyebrow}</p>
          <h1 className="mt-2 font-display text-[34px] leading-tight text-forest sm:text-[42px]">{title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-stone">{description}</p>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-stone">
          {total} product{total === 1 ? "" : "s"}
        </p>
        <SortForm value={sort} basePath={basePath} params={params} />
      </div>

      <div className="mt-6">
        {products.length === 0 ? (
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
            action={
              <Link href="/shop" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-cream transition-colors hover:bg-primary-700">
                Browse everything
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-9 lg:grid-cols-3 lg:gap-x-6 xl:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>

      <Pagination page={page} pageCount={pageCount} basePath={basePath} params={{ ...params, sort }} />
    </div>
  );
}
