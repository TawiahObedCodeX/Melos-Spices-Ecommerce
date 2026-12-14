import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Flower2, Leaf, ShoppingBag, Sprout } from "lucide-react";
import { or } from "@prisma/orm-postgres/orm-client";
import { db } from "@/lib/db";
import { getCategories, getFeaturedProducts } from "@/lib/catalogue";
import { ProductCard } from "@/components/storefront/product-card";
import { TestimonialCarousel, type TestimonialItem } from "@/components/storefront/testimonial-carousel";
import { buttonVariants } from "@/components/ui/button";
import { cn, formatMoney } from "@/lib/utils";

export const revalidate = 120;

const BENEFITS = [
  {
    categorySlug: "whole-spices",
    fallbackImage: "/images/products/black-pepper.jpg",
    title: "Whole & aromatic",
    text: "Intact seeds, bark and pods, selected for the essential oils that make spice taste alive.",
  },
  {
    categorySlug: "ground-spices",
    fallbackImage: "/images/products/jollof-blend.jpg",
    title: "Milled in small batches",
    text: "Ground to order in Accra, never left sitting in a warehouse losing its perfume.",
  },
  {
    categorySlug: "specialty-spices",
    fallbackImage: "/images/products/cinnamon.jpg",
    title: "Traceable origin",
    text: "Every jar names its country of origin and batch, so you know exactly what you are cooking with.",
  },
  {
    categorySlug: "herbs-seasonings",
    fallbackImage: "/images/products/dried-herbs.jpg",
    title: "Packed by hand",
    text: "Recyclable glass and kraft, filled and labelled in our Osu studio in small, dated lots.",
  },
];

export default async function HomePage() {
  const [featured, categories, promotions, reviews] = await Promise.all([
    getFeaturedProducts(6),
    getCategories(),
    db.orm.public.Promotion.where({ isActive: true })
      .where((p) => p.startsAt.lte(new Date()))
      .where((p) => or(p.endsAt.isNull(), p.endsAt.gte(new Date())))
      .orderBy((p) => p.position.asc())
      .limit(2)
      .all(),
    db.orm.public.ProductReview.where({ status: "APPROVED", deletedAt: null })
      .orderBy((r) => r.createdAt.desc())
      .include("user", (u) => u.select("name"))
      .include("product", (p) =>
        p
          .select("name", "slug")
          .include("images", (img) =>
            img.orderBy((x) => x.position.asc()).select("url", "isPrimary", "position"),
          ),
      )
      .limit(6)
      .all(),
  ]);

  const categoryBySlug = new Map(categories.map((category) => [category.slug, category]));
  const benefits = BENEFITS.map((benefit) => {
    const category = categoryBySlug.get(benefit.categorySlug);
    return {
      ...benefit,
      image: category?.imageUrl ?? benefit.fallbackImage,
      href: category ? `/category/${category.slug}` : "/shop",
    };
  });

  const stageProducts = featured.filter((product) => product.imageUrl).slice(0, 3);
  const mainImage = stageProducts[0]?.imageUrl || "/images/products/gift-set.jpg";
  const leftImage = stageProducts[1]?.imageUrl || "/images/products/black-pepper.jpg";
  const rightImage = stageProducts[2]?.imageUrl || "/images/products/cinnamon.jpg";
  const mainProduct = stageProducts[0] ?? null;

  const testimonials: TestimonialItem[] = reviews.flatMap((review) => {
    if (!review.product) return [];
    const image = [...review.product.images].sort((a, b) => {
      if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
      return a.position - b.position;
    })[0];
    return [
      {
        id: review.id,
        name: review.user?.name ?? "Customer",
        rating: review.rating,
        body: review.body,
        productName: review.product.name,
        productSlug: review.product.slug,
        productImage: image?.url ?? null,
      },
    ];
  });

  return (
    <>
      {/* 1 — Hero */}
      <section className="overflow-hidden bg-background">
        <div className="container grid items-center gap-10 py-14 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16 lg:py-24">
          <div className="animate-fade-up">
            <p className="label-caps flex items-center gap-3">
              <span className="rule-short" /> The Accra spice house
            </p>
            <h1 className="mt-5 font-display text-display-xl text-forest">
              A botanical pantry,
              <br />
              <span className="italic text-clay">properly</span> kept.
            </h1>
            <p className="mt-6 max-w-lg text-[15px] leading-7 text-stone">
              Single-origin peppercorns, true Ceylon cinnamon, and West African blends toasted and milled in
              small batches. We buy carefully, pack quickly, and send spices that still smell alive.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link href="/about" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "gap-2")}>
                Read more <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/shop"
                className="text-sm font-semibold text-forest underline-offset-4 transition-colors hover:text-clay hover:underline"
              >
                Shop the pantry
              </Link>
            </div>
            <p className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-stone">
              <span>Small-batch</span>
              <span className="h-1 w-1 rounded-full bg-clay/60" aria-hidden="true" />
              <span>Milled in Accra</span>
              <span className="h-1 w-1 rounded-full bg-clay/60" aria-hidden="true" />
              <span>Ghana-wide delivery</span>
            </p>
          </div>

          <div className="relative">
            <div className="relative aspect-[5/4] overflow-hidden rounded-2xl border border-line bg-sand lg:aspect-[6/5]">
              <Image
                src="/images/hero-spices.jpg"
                alt="A natural flat-lay of herbs, bark, flowers and whole spices"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 55vw"
                className="object-cover"
              />
            </div>
            <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-line bg-surface/95 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-forest shadow-soft backdrop-blur">
              <Leaf className="h-3.5 w-3.5 text-clay" aria-hidden="true" />
              Milled weekly in Accra
            </div>
            <Leaf
              className="pointer-events-none absolute -right-3 -top-4 h-12 w-12 rotate-12 text-forest/15"
              aria-hidden="true"
            />
            <Flower2
              className="pointer-events-none absolute -bottom-4 right-8 h-10 w-10 -rotate-12 text-clay/25"
              aria-hidden="true"
            />
          </div>
        </div>
      </section>

      {/* 2 — Benefits */}
      <section className="bg-surface py-16 lg:py-24">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="label-caps">Why Melo&apos;s</p>
            <h2 className="mt-3 font-display text-[32px] leading-tight text-forest sm:text-[42px]">
              What are the benefits?
            </h2>
            <p className="mt-4 text-sm leading-7 text-stone">
              Four simple things we refuse to compromise on — from the way a spice is grown to the jar it
              travels in.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map((benefit) => (
              <Link
                key={benefit.title}
                href={benefit.href}
                className="group flex flex-col items-center rounded-2xl border border-line bg-surface px-6 py-8 text-center transition-colors hover:border-forest/40"
              >
                <div className="relative h-20 w-20 overflow-hidden rounded-full bg-sand">
                  <Image
                    src={benefit.image}
                    alt=""
                    fill
                    sizes="80px"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </div>
                <h3 className="mt-5 font-display text-xl leading-snug text-forest">{benefit.title}</h3>
                <p className="mt-2 text-[13px] leading-6 text-stone">{benefit.text}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-clay">
                  Explore <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3 — About / featured ingredient */}
      <section className="border-y border-line bg-background py-16 lg:py-24">
        <div className="container grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <div className="flex items-center gap-2 text-forest">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-forest/20">
                <Leaf className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-display text-xl">Melo&apos;s Spices</span>
            </div>
            <p className="label-caps mt-7">Featured ingredient</p>
            <h2 className="mt-2 font-display text-[36px] leading-tight text-forest sm:text-[46px]">Herbal</h2>
            <p className="mt-1 font-display text-lg italic text-clay">Bark, leaf and flower, kept whole.</p>
            <div className="mt-5 max-w-xl space-y-4 text-sm leading-7 text-stone">
              <p>
                We keep a short shelf of leaves, barks and flowers with a single job: to taste alive when they
                meet the pot. True Ceylon cinnamon, bay leaf, rosemary and thyme are bought in small lots and
                turned over quickly.
              </p>
              <p>
                Nothing is ground until it is needed. Whole ingredients hold their oils better, and a jar that
                still smells of the harvest is the only kind worth keeping in the kitchen.
              </p>
            </div>
            <Link href="/about" className={cn(buttonVariants({ variant: "primary" }), "mt-7 gap-2")}>
              Read more <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div>
            <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-line bg-sand">
              <Image
                src="/images/story-cinnamon.jpg"
                alt="Cinnamon quills and dried botanicals being handled in the Melo's Spices kitchen"
                fill
                sizes="(max-width: 1024px) 100vw, 45vw"
                className="object-cover"
              />
            </div>
            <div className="mt-4 flex items-center justify-center gap-2" aria-hidden="true">
              <span className="h-1.5 w-5 rounded-full bg-forest" />
              <span className="h-1.5 w-1.5 rounded-full bg-line" />
              <span className="h-1.5 w-1.5 rounded-full bg-line" />
            </div>
          </div>
        </div>
      </section>

      {/* 4 — Featured products and main call to action */}
      <section className="bg-surface py-16 lg:py-24">
        <div className="container">
          <div className="relative overflow-hidden rounded-2xl border border-line bg-background px-4 py-10 sm:px-10 lg:py-14">
            <div className="relative mx-auto h-[340px] max-w-4xl sm:h-[440px] lg:h-[520px]">
              <div className="absolute left-0 top-12 w-[42%] -rotate-6 overflow-hidden rounded-2xl border border-line bg-sand shadow-soft sm:top-16">
                <div className="relative aspect-[4/5]">
                  <Image
                    src={leftImage}
                    alt="A Melo's Spices product from the house selection"
                    fill
                    sizes="(max-width: 640px) 42vw, 25vw"
                    className="object-cover"
                  />
                </div>
              </div>

              <div className="absolute right-0 top-16 w-[42%] rotate-6 overflow-hidden rounded-2xl border border-line bg-sand shadow-soft">
                <div className="relative aspect-[4/5]">
                  <Image
                    src={rightImage}
                    alt="A Melo's Spices product from the house selection"
                    fill
                    sizes="(max-width: 640px) 42vw, 25vw"
                    className="object-cover"
                  />
                </div>
              </div>

              <div className="absolute left-1/2 top-0 z-10 w-[52%] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-sand shadow-lift">
                <div className="relative aspect-[4/5]">
                  <Image
                    src={mainImage}
                    alt={mainProduct?.name ?? "Melo's Spices featured product"}
                    fill
                    priority
                    sizes="(max-width: 640px) 52vw, 32vw"
                    className="object-cover"
                  />
                </div>
              </div>

              <Leaf className="pointer-events-none absolute -left-2 bottom-4 h-12 w-12 rotate-12 text-forest/20" aria-hidden="true" />
              <Sprout className="pointer-events-none absolute -right-2 bottom-10 h-10 w-10 -rotate-12 text-forest/20" aria-hidden="true" />
              <Flower2 className="pointer-events-none absolute right-10 top-2 h-10 w-10 text-clay/30" aria-hidden="true" />
            </div>

            {mainProduct ? (
              <p className="mt-3 text-center text-xs text-stone">
                Featured ·{" "}
                <Link href={`/product/${mainProduct.slug}`} className="font-semibold text-forest hover:text-clay">
                  {mainProduct.name}
                </Link>{" "}
                · from {formatMoney(Number(mainProduct.price))}
              </p>
            ) : null}
          </div>

          <div className="mx-auto mt-10 max-w-2xl text-center">
            <p className="label-caps">The house selection</p>
            <h2 className="mt-3 font-display text-[34px] leading-tight text-forest sm:text-[48px]">
              Bring the spice garden home.
            </h2>
            <p className="mt-4 text-sm leading-7 text-stone">
              Whole spices, small-batch blends and considered gift sets — packed in Accra and sent out while
              the aroma is still worth having.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/about"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "bg-surface")}
              >
                Read more
              </Link>
              <Link href="/shop" className={cn(buttonVariants({ variant: "gold", size: "lg" }), "gap-2")}>
                <ShoppingBag className="h-4 w-4" aria-hidden="true" /> Order now
              </Link>
            </div>
          </div>

          {featured.length > 0 ? (
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.slice(0, 3).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : null}

          {promotions.length > 0 ? (
            <div className="mt-12 grid gap-4 md:grid-cols-2">
              {promotions.map((promotion) => (
                <Link
                  key={promotion.id}
                  href={promotion.bannerUrl ?? "/shop"}
                  className="group flex items-center gap-4 rounded-2xl border border-line bg-background p-4 transition-colors hover:border-forest/30"
                >
                  {promotion.bannerImage ? (
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-sand">
                      <Image
                        src={promotion.bannerImage}
                        alt=""
                        fill
                        sizes="64px"
                        className="object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                  ) : null}
                  <div className="min-w-0">
                    <p className="label-caps">Current edit</p>
                    <p className="mt-1 font-display text-lg leading-snug text-forest">{promotion.name}</p>
                    <p className="line-clamp-1 text-xs text-stone">{promotion.description}</p>
                  </div>
                  <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-clay transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* 5 — Customer testimonials */}
      {testimonials.length > 0 ? (
        <section className="border-y border-line bg-surface py-16 lg:py-24">
          <div className="container max-w-3xl text-center">
            <p className="label-caps">From the kitchen table</p>
            <h2 className="mt-3 font-display text-[32px] leading-tight text-forest sm:text-[42px]">
              What cooks tell us
            </h2>
            <TestimonialCarousel items={testimonials} />
          </div>
        </section>
      ) : null}
    </>
  );
}
