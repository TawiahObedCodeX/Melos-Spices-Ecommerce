import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { getCategories } from "@/lib/catalogue";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";

export const metadata: Metadata = {
  title: "Spice categories",
  description:
    "Browse Melo's Spices by category — whole spices, ground spices, small-batch blends, herbs, pantry ingredients, specialty spices and gift sets.",
  alternates: { canonical: "/categories" },
};

export const revalidate = 120;

export default async function CategoriesPage() {
  const categories = await getCategories();

  return (
    <div className="container py-8 lg:py-12">
      <Breadcrumbs items={[{ label: "Categories" }]} />
      <div className="mt-5 max-w-2xl border-b border-line pb-7">
        <p className="label-caps">Browse the shelves</p>
        <h1 className="mt-2 font-display text-[36px] leading-tight text-forest sm:text-[46px]">
          Every corner of the spice kitchen
        </h1>
        <p className="mt-3 text-sm leading-7 text-stone">
          Seven shelves, organised the way we actually cook: whole spices for grinding, blends for the
          pot, herbs for finishing, and gifts for the people who deserve a better pantry.
        </p>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category, index) => (
          <Link
            key={category.id}
            href={`/category/${category.slug}`}
            className="group relative flex min-h-[260px] overflow-hidden rounded-[1.75rem] bg-sand"
          >
            {category.imageUrl ? (
              <Image
                src={category.imageUrl}
                alt={category.name}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
                priority={index < 3}
              />
            ) : null}
            <div className="absolute inset-0 bg-linear-to-t from-ink/80 via-ink/25 to-transparent" />
            <div className="relative z-10 mt-auto p-6 text-cream">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
                {category._count.products} product{category._count.products === 1 ? "" : "s"}
              </p>
              <h2 className="mt-2 font-display text-[26px] leading-tight">{category.name}</h2>
              {category.description ? (
                <p className="mt-1.5 line-clamp-2 max-w-sm text-[13px] leading-relaxed text-cream/70">
                  {category.description}
                </p>
              ) : null}
              <span className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-cream">
                Browse <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
