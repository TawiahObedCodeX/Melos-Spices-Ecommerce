import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { getCategories } from "@/lib/catalogue";

export const metadata: Metadata = {
  title: "Spice categories",
  description:
    "Browse Melo's Spices by category — whole spices, ground spices, small-batch blends, herbs, collection ingredients, specialty spices and gift sets.",
  alternates: { canonical: "/categories" },
};

export const revalidate = 120;

export default async function CategoriesPage() {
  const categories = await getCategories();
  const totalProducts = categories.reduce((sum, category) => sum + category._count.products, 0);

  return (
    <div className="overflow-hidden bg-background">
      <section className="border-b border-border bg-sand/60">
        <div className="container grid gap-10 py-12 sm:py-14 lg:grid-cols-[1.15fr_0.85fr] lg:items-end lg:py-18">
          <div className="max-w-3xl">
            <p className="eyebrow">Shop by category</p>
            <h1 className="mt-4 font-display text-display-lg text-forest">
              Find your flavour, <span className="italic text-primary">one corner at a time.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-[15px] leading-8 text-muted-foreground sm:text-[17px]">
              From everyday essentials to distinctive blends, explore the Melo&apos;s Spices collection by category and
              discover the ingredients that make meals unforgettable.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-[13px] font-semibold text-white shadow-soft transition hover:bg-primary-700"
              >
                Explore the collection <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/offers"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-6 py-3 text-[13px] font-semibold text-forest transition hover:border-primary/30 hover:text-primary"
              >
                View offers
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:max-w-md lg:justify-self-end">
            <div className="rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft">
              <p className="font-display text-4xl text-primary">{String(categories.length).padStart(2, "0")}</p>
              <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Curated categories</p>
            </div>
            <div className="rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft">
              <p className="font-display text-4xl text-forest">{totalProducts}</p>
              <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Products to explore</p>
            </div>
          </div>
        </div>
      </section>

      <section className="container py-12 sm:py-14 lg:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Browse by category</p>
            <h2 className="mt-2 font-display text-display-sm text-forest">Pick a corner of the collection</h2>
          </div>
          <p className="max-w-sm text-[13px] leading-6 text-muted-foreground">
            Follow the aroma. Each card opens a focused selection, sorted and ready to explore.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {categories.map((category, index) => (
            <Link
              key={category.id}
              href={`/category/${category.slug}`}
              className={[
                "group relative flex min-h-70 flex-col justify-end overflow-hidden rounded-3xl border border-border/70 bg-sand shadow-soft transition-all duration-500 hover:-translate-y-1 hover:shadow-lift sm:min-h-80 animate-fade-up",
                index === 0 ? "sm:col-span-2 lg:col-span-1 lg:row-span-2 lg:min-h-155" : "",
              ].join(" ")}
              style={{ animationDelay: `${Math.min(index, 6) * 60}ms` }}
            >
              {category.imageUrl ? (
                <Image
                  src={category.imageUrl}
                  alt={category.name}
                  fill
                  sizes={
                    index === 0
                      ? "(max-width: 640px) 100vw, (max-width: 1024px) 100vw, 33vw"
                      : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  }
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  priority={index < 3}
                />
              ) : (
                <div className="absolute inset-0 bg-linear-to-br from-primary/20 via-secondary/15 to-accent/25" />
              )}
              <div className="absolute inset-0 bg-linear-to-t from-ink/90 via-ink/35 to-transparent transition-opacity duration-500 group-hover:from-ink/95" />

              <div className="relative z-10 flex items-start justify-between p-5">
                <span className="rounded-full border border-cream/30 bg-forest/40 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur-sm">
                  {category._count.products} product{category._count.products === 1 ? "" : "s"}
                </span>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-background/15 text-white backdrop-blur-sm transition-all duration-300 group-hover:bg-accent group-hover:text-forest">
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>

              <div className="relative z-10 mt-auto p-6 sm:p-7">
                <h2 className="font-display text-[26px] leading-tight text-white sm:text-[30px]">
                  {category.name}
                </h2>
                {category.description ? (
                  <p className="mt-2 line-clamp-2 max-w-sm text-[13px] leading-relaxed text-white/75">
                    {category.description}
                  </p>
                ) : null}
                <span className="mt-5 inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-accent">
                  Browse collection <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          ))}
        </div>

        {categories.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-border bg-surface p-10 text-center">
            <p className="font-display text-2xl text-forest">Our shelves are being restocked</p>
            <p className="mt-2 text-sm text-muted-foreground">Check back shortly or explore the full collection in the meantime.</p>
            <Link
              href="/shop"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white transition hover:bg-primary-700"
            >
              Explore the collection <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : null}
      </section>
    </div>
  );
}
