import type { Metadata } from "next";
import { listProducts } from "@/lib/catalogue";
import { CollectionPage } from "@/components/storefront/collection-page";

export const metadata: Metadata = {
  title: "Best-selling spices",
  description: "The Melo's Spices jars our customers reorder most — from Tellicherry pepper to jollof blend.",
  alternates: { canonical: "/best-sellers" },
};

export const revalidate = 300;

export default async function BestSellersPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; page?: string }>;
}) {
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const result = await listProducts({
    bestSeller: true,
    sort: query.sort ?? "popular",
    page,
    pageSize: 12,
  });

  return (
    <CollectionPage
      eyebrow="Tried and trusted"
      title="Best sellers"
      description="The jars that leave the shelves fastest. These are the spices our customers come back for, order after order."
      products={result.products}
      total={result.total}
      page={result.page}
      pageCount={result.pageCount}
      basePath="/best-sellers"
      sort={query.sort ?? "popular"}
      params={{ sort: query.sort }}
      emptyTitle="No best sellers yet"
      emptyDescription="Once customers start reordering, the most-loved products will appear here."
    />
  );
}
