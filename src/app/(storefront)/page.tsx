import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Flame,
  Leaf,
  Sparkles,
  Sprout,
  Truck,
} from "lucide-react";
import { or } from "@prisma/orm-postgres/orm-client";
import { db } from "@/lib/db";
import { getBestSellers, getCategories, getFeaturedProducts } from "@/lib/catalogue";
import { ProductCard, RatingStars } from "@/components/storefront/product-card";
import { TestimonialCarousel, type TestimonialItem } from "@/components/storefront/testimonial-carousel";
import { NewsletterForm } from "@/components/storefront/newsletter-form";
import { Reveal } from "@/components/storefront/reveal";
import { buttonVariants } from "@/components/ui/button";
import { cn, formatMoney } from "@/lib/utils";

export const revalidate = 120;

const WHY = [
  {
    icon: Sprout,
    title: "Quality ingredients",
    text: "Sourced from growers and importers we can name, then bought in small lots at the height of the season.",
  },
  {
    icon: Flame,
    title: "Authentic flavours",
    text: "West African blends mixed the way they are actually cooked — jollof, suya, shito and berbere with real heat.",
  },
  {
    icon: Sparkles,
    title: "Carefully selected",
    text: "Every whole spice is inspected, smelled and tasted before it earns a place on our shelf.",
  },
  {
    icon: Truck,
    title: "Reliable delivery",
    text: "Packed the day it is milled, dispatched across Ghana, and tracked from our Osu studio to your kitchen.",
  },
];

const TRUST_POINTS = ["Small-batch", "Milled in Accra", "Ghana-wide delivery"];

export default async function HomePage() {
  const [featured, bestSellers, categories, promotions, reviews] = await Promise.all([
    getFeaturedProducts(6),
    getBestSellers(4),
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

  const heroProduct = featured.find((product) => product.imageUrl) ?? null;
  const heroImage = heroProduct?.imageUrl ?? "/images/hero-spices.jpg";
  const secondaryCategoryImages = new Map(
    categories.map((category) => [category.slug, category.imageUrl]),
  );
  const shelfCategories = categories.slice(0, 5);
  const showcase = bestSellers.length > 0 ? bestSellers : featured.slice(0, 4);
  const primaryPromo = promotions[0] ?? null;
  const secondaryPromo = promotions[1] ?? null;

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

  const reviewAverage =
    testimonials.length > 0
      ? testimonials.reduce((sum, review) => sum + review.rating, 0) / testimonials.length
      : null;

  return (
    <>
      {/* 1 — Editorial hero */}
      <section className="relative overflow-hidden bg-background">
        <div
          className="pointer-events-none absolute inset-0 grain opacity-60"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-32 -top-32 h-[420px] w-[420px] rounded-full border border-secondary/15"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -left-24 bottom-0 h-56 w-56 rounded-full bg-sand/70 blur-3xl"
          aria-hidden="true"
        />

        <div className="container relative grid items-center gap-12 py-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16 lg:py-20 xl:py-24">
          <div className="animate-fade-up">
            <p className="eyebrow">A world of flavour · Accra</p>
            <h1 className="mt-5 font-display text-display-xl uppercase text-forest">
              Bring your
              <br />
              kitchen to <span className="italic text-primary">life.</span>
            </h1>
            <p className="mt-6 max-w-lg text-[15px] leading-7 text-stone sm:text-base">
              Discover the richness of authentic African spices — sun-dried chillies, whole Ceylon cinnamon,
              and blends toasted and milled in small batches. Every meal becomes an occasion.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3 sm:gap-4">
              <Link href="/shop" className={cn(buttonVariants({ variant: "primary", size: "lg" }), "gap-2")}>
                Shop our spices
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/categories"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "bg-background/60")}
              >
                Explore our collection
              </Link>
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
              {reviewAverage !== null ? (
                <span className="flex items-center gap-2">
                  <RatingStars value={reviewAverage} count={testimonials.length} size={13} />
                </span>
              ) : null}
              <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone">
                {TRUST_POINTS.map((point, index) => (
                  <li key={point} className="flex items-center gap-2">
                    {index > 0 ? (
                      <span className="h-1 w-1 rounded-full bg-secondary/60" aria-hidden="true" />
                    ) : null}
                    <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[560px] lg:max-w-none">
            <div className="relative aspect-[4/5] overflow-hidden rounded-t-[9rem] rounded-b-2xl border border-border bg-sand shadow-lift sm:aspect-[5/5] lg:aspect-[4/4.7]">
              <Image
                src={heroImage}
                alt="A warm arrangement of whole and ground spices at Melo's Spices"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 48vw"
                className="object-cover"
              />
              <div
                className="absolute inset-0 bg-linear-to-t from-forest/45 via-transparent to-transparent"
                aria-hidden="true"
              />
              <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
                <div className="spice-seal h-24 w-24 border-accent/70 bg-forest/90 backdrop-blur sm:h-28 sm:w-28">
                  <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span className="mt-1 font-display text-[13px] leading-tight text-cream">Milled fresh</span>
                  <span className="mt-1 text-[8px] font-semibold uppercase tracking-[0.22em] text-cream/70">
                    Accra · weekly
                  </span>
                </div>
              </div>
            </div>

            {heroProduct ? (
              <Link
                href={`/product/${heroProduct.slug}`}
                className="group absolute -bottom-5 left-3 flex max-w-[290px] items-center gap-3 rounded-2xl border border-border bg-surface/95 p-3 shadow-lift backdrop-blur transition-transform duration-300 hover:-translate-y-1 sm:left-5 sm:p-3.5"
              >
                {heroProduct.imageUrl ? (
                  <span className="relative h-16 w-14 shrink-0 overflow-hidden rounded-xl bg-sand">
                    <Image
                      src={heroProduct.imageUrl}
                      alt=""
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </span>
                ) : null}
                <span className="min-w-0">
                  <span className="block text-[9px] font-semibold uppercase tracking-[0.18em] text-secondary">
                    This week&apos;s jar
                  </span>
                  <span className="mt-0.5 block truncate font-display text-[15px] leading-tight text-forest">
                    {heroProduct.name}
                  </span>
                  <span className="mt-1 flex items-center gap-2 text-[12px] font-semibold text-primary">
                    {formatMoney(Number(heroProduct.price))}
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </span>
              </Link>
            ) : null}

            <span
              className="pointer-events-none absolute -left-5 top-16 hidden h-24 w-24 rounded-full border border-dashed border-secondary/40 lg:block"
              aria-hidden="true"
            />
          </div>
        </div>
      </section>

      {/* 2 — Shop by category */}
      <section className="bg-surface py-16 lg:py-24">
        <div className="container">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <p className="eyebrow">Shop by category</p>
              <h2 className="mt-2.5 font-display text-display-sm text-forest">
                Every shelf, a different fire.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-stone">
                From whole pods and bark to blends built for the pot — start with the way you cook.
              </p>
            </div>
            <Link
              href="/categories"
              className="group inline-flex shrink-0 items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-primary hover:text-primary-700"
            >
              All categories
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          <Reveal className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:grid-rows-2">
            {shelfCategories.map((category, index) => {
              const large = index === 0;
              return (
                <Link
                  key={category.id}
                  href={`/category/${category.slug}`}
                  className={cn(
                    "group relative flex min-h-[220px] overflow-hidden rounded-2xl border border-border/50 bg-sand",
                    large && "sm:col-span-2 lg:col-span-2 lg:row-span-2 lg:min-h-[420px]",
                  )}
                >
                  {category.imageUrl ? (
                    <Image
                      src={category.imageUrl}
                      alt={category.name}
                      fill
                      sizes={large ? "(max-width: 1024px) 100vw, 50vw" : "(max-width: 640px) 100vw, 25vw"}
                      className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      priority={index < 2}
                    />
                  ) : null}
                  <div
                    className="absolute inset-0 bg-linear-to-t from-forest/90 via-forest/30 to-forest/5"
                    aria-hidden="true"
                  />
                  <div className="relative z-10 mt-auto flex w-full items-end justify-between gap-3 p-5 text-cream sm:p-6">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                        {category._count.products} product{category._count.products === 1 ? "" : "s"}
                      </p>
                      <h3 className={cn("mt-1.5 font-display leading-tight", large ? "text-[28px] sm:text-[34px]" : "text-[20px]")}>
                        {category.name}
                      </h3>
                      <p
                        className={cn(
                          "mt-1 max-w-sm text-[12px] leading-relaxed text-cream/70",
                          large ? "line-clamp-2" : "line-clamp-1",
                        )}
                      >
                        {category.description}
                      </p>
                    </div>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-cream/25 bg-cream/10 text-cream backdrop-blur transition-colors group-hover:border-accent group-hover:bg-accent group-hover:text-forest-900">
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </Reveal>
        </div>
      </section>

      {/* 3 — Best sellers */}
      <section className="bg-background py-16 lg:py-24">
        <div className="container">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <p className="eyebrow">The house favourites</p>
              <h2 className="mt-2.5 font-display text-display-sm text-forest">
                Best sellers, still warm from the mill.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-stone">
                The jars our customers reorder — chosen for aroma, honesty and the way they change a dish.
              </p>
            </div>
            <Link
              href="/best-sellers"
              className="group inline-flex shrink-0 items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-primary hover:text-primary-700"
            >
              Shop best sellers
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          {showcase.length > 0 ? (
            <Reveal className="mt-8 grid grid-cols-2 gap-x-4 gap-y-9 lg:grid-cols-4 lg:gap-x-6">
              {showcase.map((product, index) => (
                <ProductCard key={product.id} product={product} priority={index < 2} />
              ))}
            </Reveal>
          ) : null}

          <div className="mt-10 flex justify-center">
            <Link
              href="/shop"
              className={cn(buttonVariants({ variant: "outline", size: "lg" }), "bg-background")}
            >
              Browse the full pantry
            </Link>
          </div>
        </div>
      </section>

      {/* 4 — Brand storytelling */}
      <section className="relative overflow-hidden bg-sand py-16 lg:py-24">
        <div className="pointer-events-none absolute inset-0 grain opacity-50" aria-hidden="true" />
        <Reveal className="container relative grid items-center gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
          <div className="relative mx-auto w-full max-w-[520px]">
            <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-border/70 bg-background shadow-soft">
              <Image
                src="/images/story-cinnamon.jpg"
                alt="Cinnamon quills and dried botanicals being handled in the Melo's Spices kitchen"
                fill
                sizes="(max-width: 1024px) 100vw, 45vw"
                className="object-cover"
              />
            </div>
            <div className="absolute -bottom-6 -right-2 w-[46%] overflow-hidden rounded-2xl border-4 border-sand bg-background shadow-lift sm:-right-6">
              <div className="relative aspect-square">
                <Image
                  src={secondaryCategoryImages.get("whole-spices") ?? "/images/about-spices.jpg"}
                  alt="Whole spices in the Melo's Spices studio"
                  fill
                  sizes="220px"
                  className="object-cover"
                />
              </div>
            </div>
            <div className="absolute -left-3 -top-4 hidden h-20 w-20 items-center justify-center rounded-full border border-primary/20 bg-background/90 text-center shadow-soft backdrop-blur sm:flex">
              <p className="font-display text-[12px] leading-tight text-primary">
                Est.
                <br />
                2019
              </p>
            </div>
          </div>

          <div>
            <p className="eyebrow">Our story</p>
            <h2 className="mt-2.5 font-display text-display-md text-forest">
              Flavour with a <span className="italic text-primary">passport.</span>
            </h2>
            <div className="mt-5 space-y-4 text-[15px] leading-8 text-stone">
              <p>
                Melo&apos;s began in a small Osu kitchen with a simple frustration: the pepper in the cupboard
                smelled of dust, and the jollof spice tasted mostly of salt.
              </p>
              <p>
                So we started buying whole — Tellicherry pepper from the Malabar coast, Ceylon cinnamon from
                southern Sri Lanka, cloves from Zanzibar — and milling it ourselves, in small batches, the same
                week it ships. Then we built blends around the way Ghana actually cooks.
              </p>
              <p className="border-l-2 border-secondary pl-4 font-display text-[19px] italic leading-relaxed text-forest">
                “If it does not earn a place on the stove, it does not earn a place on our shelf.”
              </p>
            </div>

            <dl className="mt-7 grid grid-cols-3 gap-3 border-t border-border/70 pt-6">
              {[
                ["18", "spices on shelf"],
                ["7", "house shelves"],
                ["GHS 500+", "free delivery"],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="font-display text-[26px] leading-none text-primary">{value}</dt>
                  <dd className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone">
                    {label}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/about" className={cn(buttonVariants({ variant: "primary" }), "gap-2")}>
                Read our story
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex h-11 items-center rounded-full border border-forest/20 px-6 text-sm font-semibold text-forest transition-colors hover:border-primary hover:text-primary"
              >
                Visit the studio
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 5 — Promotional banner */}
      {primaryPromo ? (
        <section className="bg-background py-16 lg:py-24">
          <div className="container">
            <div className="overflow-hidden rounded-3xl bg-primary text-cream shadow-lift">
              <Reveal className="grid items-stretch lg:grid-cols-[1.1fr_0.9fr]">
                <div className="relative flex flex-col justify-center p-7 sm:p-10 lg:p-14">
                  <div
                    className="pointer-events-none absolute inset-0 grain-light opacity-60"
                    aria-hidden="true"
                  />
                  <div className="relative">
                    <p className="inline-flex items-center gap-2 rounded-full border border-cream/25 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                      <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                      {primaryPromo.name}
                    </p>
                    <h2 className="mt-5 max-w-xl font-display text-[34px] leading-[1.05] text-cream sm:text-[46px] lg:text-[54px]">
                      The pot deserves better spice.
                    </h2>
                    <p className="mt-4 max-w-md text-sm leading-7 text-cream/75 sm:text-[15px]">
                      {primaryPromo.description ??
                        "Build the perfect pot with our house jollof blend and Tellicherry pepper."}
                    </p>
                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      <Link
                        href={primaryPromo.bannerUrl ?? "/shop"}
                        className={cn(buttonVariants({ variant: "gold", size: "lg" }), "gap-2")}
                      >
                        Shop the edit
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                      <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-cream/60">
                        Limited harvest · while stock lasts
                      </span>
                    </div>
                  </div>
                </div>
                <div className="relative min-h-65 overflow-hidden lg:min-h-105">
                  {primaryPromo.bannerImage ? (
                    <Image
                      src={primaryPromo.bannerImage}
                      alt={primaryPromo.name}
                      fill
                      sizes="(max-width: 1024px) 100vw, 45vw"
                      className="object-cover"
                    />
                  ) : (
                    <Image
                      src="/images/products/jollof-blend.jpg"
                      alt=""
                      fill
                      sizes="(max-width: 1024px) 100vw, 45vw"
                      className="object-cover"
                    />
                  )}
                  <div
                    className="absolute inset-0 bg-linear-to-t from-primary/40 via-transparent to-transparent lg:bg-linear-to-r lg:from-primary/30 lg:to-transparent"
                    aria-hidden="true"
                  />
                </div>
              </Reveal>
            </div>

            {secondaryPromo ? (
              <Link
                href={secondaryPromo.bannerUrl ?? "/gift-sets"}
                className="group mt-3 flex flex-col gap-4 rounded-2xl border border-border bg-forest p-4 text-cream transition-colors hover:border-accent/50 sm:flex-row sm:items-center sm:p-5"
              >
                {secondaryPromo.bannerImage ? (
                  <span className="relative h-20 w-full shrink-0 overflow-hidden rounded-xl bg-sand sm:h-20 sm:w-24">
                    <Image
                      src={secondaryPromo.bannerImage}
                      alt=""
                      fill
                      sizes="96px"
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  </span>
                ) : null}
                <span className="min-w-0 flex-1">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                    Also in season
                  </span>
                  <span className="mt-1 block font-display text-[21px] leading-tight">{secondaryPromo.name}</span>
                  <span className="mt-0.5 block line-clamp-1 text-[13px] text-cream/60">
                    {secondaryPromo.description}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                  Discover
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </span>
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* 6 — Why Melo's */}
      <section className="bg-surface py-16 lg:py-24">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow justify-center">Why Melo&apos;s</p>
            <h2 className="mt-2.5 font-display text-display-sm text-forest">
              Four things we refuse to compromise.
            </h2>
            <p className="mt-3 text-sm leading-7 text-stone">
              From the way a spice is grown to the jar it travels in, every choice is made for flavour.
            </p>
          </div>

          <Reveal className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {WHY.map((item, index) => (
              <div key={item.title} className="group border-t border-border pt-5">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/8 text-primary transition-colors group-hover:bg-primary group-hover:text-cream">
                    <item.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-display text-2xl text-border">0{index + 1}</span>
                </div>
                <h3 className="mt-4 font-display text-[21px] leading-snug text-forest">{item.title}</h3>
                <p className="mt-1.5 text-[13px] leading-6 text-stone">{item.text}</p>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      {/* 7 — Customer testimonials */}
      {testimonials.length > 0 ? (
        <section className="relative overflow-hidden bg-sand py-16 lg:py-24">
          <div className="pointer-events-none absolute inset-0 grain opacity-40" aria-hidden="true" />
          <Reveal className="container relative max-w-3xl text-center">
            <p className="eyebrow justify-center">From the kitchen table</p>
            <h2 className="mt-2.5 font-display text-display-sm text-forest">
              What cooks tell us.
            </h2>
            <TestimonialCarousel items={testimonials} />
          </Reveal>
        </section>
      ) : null}

      {/* 8 — Newsletter */}
      <section id="newsletter" className="bg-background py-16 lg:py-24">
        <div className="container">
          <Reveal className="relative overflow-hidden rounded-3xl bg-forest px-6 py-10 text-cream shadow-lift sm:px-10 lg:px-14 lg:py-14">
            <div className="pointer-events-none absolute inset-0 grain-light opacity-60" aria-hidden="true" />
            <div
              className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border border-accent/20"
              aria-hidden="true"
            />
            <div className="relative grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14">
              <div>
                <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
                  <Leaf className="h-4 w-4" aria-hidden="true" />
                  Join the spice list
                </p>
                <h2 className="mt-3 max-w-md font-display text-[32px] leading-[1.08] text-cream sm:text-[42px]">
                  Good flavour, delivered.
                </h2>
                <p className="mt-3 max-w-md text-sm leading-7 text-cream/70">
                  Recipes, harvest notes and first access to new blends — written from our kitchen in Accra,
                  never more than twice a month.
                </p>
                <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-cream/60">
                  {["Early access", "Recipe notes", "No noise"].map((point) => (
                    <li key={point} className="flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <NewsletterForm tone="dark" />
                <p className="mt-3 text-[10px] leading-relaxed text-cream/40">
                  By subscribing you agree to our{" "}
                  <Link href="/policies/privacy" className="underline underline-offset-2 hover:text-cream/70">
                    privacy policy
                  </Link>
                  . Unsubscribe at any time.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
