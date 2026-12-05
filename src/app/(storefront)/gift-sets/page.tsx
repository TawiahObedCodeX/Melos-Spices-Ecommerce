import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories, listProducts } from "@/lib/catalogue";
import { CollectionPage } from "@/components/storefront/collection-page";

export const metadata: Metadata = {
  title: "Gift sets",
  description: "Considered spice gifts from Melo's Spices — boxed sets for cooks, hosts and new kitchens.",
  alternates: { canonical: "/gift-sets" },
};

export const revalidate = 120;

export default async function GiftSetsPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; page?: string }>;
}) {
  const query = await searchParams;
  const categories = await getCategories();
  const category = categories.find((entry) => entry.slug === "gift-sets");
  if (!category) notFound();

  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const result = await listProducts({
    category: "gift-sets",
    sort: query.sort,
    page,
    pageSize: 12,
  });

  return (
    <CollectionPage
      eyebrow="For the cooks you love"
      title="Gift sets"
      description="Boxed sets built around real cooking: a signature collection, a pepper lover's kit, and gifts that get used rather than displayed."
      products={result.products}
      total={result.total}
      page={result.page}
      pageCount={result.pageCount}
      basePath="/gift-sets"
      sort={query.sort ?? "newest"}
      params={{ sort: query.sort }}
      imageUrl={category.imageUrl}
      emptyTitle="Gift sets are being assembled"
      emptyDescription="New gift boxes are on the way. Contact us for a custom set in the meantime."
    />
  );
}
