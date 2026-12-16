import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories, listProducts } from "@/lib/catalogue";
import { CollectionPage } from "@/components/storefront/collection-page";

export const revalidate = 120;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = (await getCategories()).find((entry) => entry.slug === slug);
  if (!category) return { title: "Category not found" };
  return {
    title: category.name,
    description:
      category.description ??
      `Shop ${category.name.toLowerCase()} from Melo's Spices, freshly milled in Accra.`,
    alternates: { canonical: `/category/${category.slug}` },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string; page?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const categories = await getCategories();
  const category = categories.find((entry) => entry.slug === slug);
  if (!category) notFound();

  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const result = await listProducts({
    category: slug,
    sort: query.sort,
    page,
    pageSize: 12,
  });

  return (
    <CollectionPage
      eyebrow="Category"
      title={category.name}
      description={
        category.description ??
        `Shop ${category.name.toLowerCase()} from Melo's Spices. Carefully selected spices and seasonings for everyday cooking.`
      }
      products={result.products}
      total={result.total}
      page={result.page}
      pageCount={result.pageCount}
      basePath={`/category/${category.slug}`}
      sort={query.sort ?? "newest"}
      params={{ sort: query.sort }}
      imageUrl={category.imageUrl}
      emptyTitle={`${category.name} is being restocked`}
      emptyDescription="This shelf is empty at the moment. Browse the full collection or check back shortly."
    />
  );
}
