import type { Metadata } from "next";
import { listProducts } from "@/lib/catalogue";
import { CollectionPage } from "@/components/storefront/collection-page";

export const metadata: Metadata = {
  title: "New arrivals",
  description: "The newest spices, blends and collection additions at Melo's Spices.",
  alternates: { canonical: "/new-arrivals" },
};

export const revalidate = 120;

export default async function NewArrivalsPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; page?: string }>;
}) {
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const result = await listProducts({
    newArrivals: true,
    sort: query.sort ?? "newest",
    page,
    pageSize: 12,
  });

  return (
    <CollectionPage
      eyebrow="Just landed"
      title="New arrivals"
      description="Fresh harvests, new blends and limited lots from the spice kitchen. Newest first."
      products={result.products}
      total={result.total}
      page={result.page}
      pageCount={result.pageCount}
      basePath="/new-arrivals"
      sort={query.sort ?? "newest"}
      params={{ sort: query.sort }}
      emptyTitle="Nothing new this month"
      emptyDescription="We add new lots as harvests arrive. Browse the full collection in the meantime."
    />
  );
}
