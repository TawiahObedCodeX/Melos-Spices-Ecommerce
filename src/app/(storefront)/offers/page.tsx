import type { Metadata } from "next";
import { listProducts } from "@/lib/catalogue";
import { CollectionPage } from "@/components/storefront/collection-page";

export const metadata: Metadata = {
  title: "Offers & seasonal pricing",
  description: "Current offers on Melo's Spices — seasonal pricing on whole spices, blends and gift sets.",
  alternates: { canonical: "/offers" },
};

export const dynamic = "force-dynamic";

export default async function OffersPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; page?: string }>;
}) {
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const result = await listProducts({
    offers: true,
    sort: query.sort ?? "newest",
    page,
    pageSize: 12,
  });

  return (
    <CollectionPage
      eyebrow="Better prices, same spice"
      title="Current offers"
      description="Seasonal reductions on lots we bought well. When they are gone, they are gone — prices return to normal."
      products={result.products}
      total={result.total}
      page={result.page}
      pageCount={result.pageCount}
      basePath="/offers"
      sort={query.sort ?? "newest"}
      params={{ sort: query.sort }}
      emptyTitle="No offers right now"
      emptyDescription="There are no active reductions at the moment. Join the newsletter to hear first."
    />
  );
}
