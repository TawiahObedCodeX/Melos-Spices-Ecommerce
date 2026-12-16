import type { Metadata } from "next";
import { listProducts } from "@/lib/catalogue";
import { CollectionPage } from "@/components/storefront/collection-page";

export const metadata: Metadata = {
  title: "Search",
  description: "Search the Melo's Spices catalogue.",
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string; page?: string }>;
}) {
  const query = await searchParams;
  const q = (query.q ?? "").trim();
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);

  const result = q
    ? await listProducts({ q, sort: query.sort, page, pageSize: 12 })
    : { products: [], total: 0, page: 1, pageCount: 1, pageSize: 12 };

  return (
    <CollectionPage
      eyebrow="Search"
      title={q ? `Results for “${q}”` : "Search the collection"}
      description={
        q
          ? `${result.total} match${result.total === 1 ? "" : "es"} across our spices, blends, herbs and gifts.`
          : "Search by spice, dish, origin or note — try “jollof”, “cinnamon” or “gift”."
      }
      products={result.products}
      total={result.total}
      page={result.page}
      pageCount={result.pageCount}
      basePath="/search"
      sort={query.sort ?? "newest"}
      params={{ q, sort: query.sort }}
      emptyTitle={q ? "No matches found" : "Start typing above"}
      emptyDescription={
        q
          ? "Try a shorter search, a different spelling, or browse all categories."
          : "Use the search icon in the header to look through the whole catalogue."
      }
    />
  );
}
