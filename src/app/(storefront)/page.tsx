import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Leaf,
  Package,
  ShieldCheck,
  Sparkles,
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
    icon: Leaf,
    title: "Quality ingredients",
    text: "Carefully sourced spices selected for aroma, purity, and honest flavour.",
  },
  {
    icon: Sparkles,
    title: "Carefully selected",
    text: "Small-batch choices that earn their place in real everyday cooking.",
  },
  {
    icon: ShieldCheck,
    title: "Authentic flavours",
    text: "Blends and whole spices that taste vibrant, warm, and true to their roots.",
  },
  {
    icon: Truck,
    title: "Reliable delivery",
    text: "Thoughtful packing and dependable delivery from our kitchen to yours.",
  },
];

const TRUST_POINTS = ["Premium quality", "Small-batch selection", "Delivered with care"];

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

  const heroProduct = featured.find((product) => product.imageUrl) ?? bestSellers[0] ?? null;
  const heroImage = "/images/melos/african-calabash.png";
  const heroProductImage = heroProduct?.imageUrl ?? "/images/melos/ginger-garlic-mix.png";
  const secondaryCategoryImages = new Map(
    categories.map((category) => [category.slug, category.imageUrl]),
  );
  const shelfCategories = categories.slice(0, 4);
  const showcase = (bestSellers.length > 0 ? bestSellers : featured).slice(0, 4);
  const primaryPromo = promotions[0] ?? null;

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
      {/* 1 — Hero */}
      <section className="relative overflow-hidden bg-background">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[72%] bg-[linear-gradient(180deg,#F3EEE6_0%,#F7F5F0_100%)]" aria-hidden="true" />
        <div className="container relative grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:py-20 xl:py-24">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">Melo&apos;s Spices · Modern spice boutique</p>
            <h1 className="mt-5 font-display text-display-xl text-forest">
              A little spice.
              <br />
              <span className="italic text-primary">A lot of magic.</span>
            </h1>
            <p className="mt-6 max-w-xl text-[15px] leading-8 text-muted-foreground sm:text-[17px]">
              Discover beautiful flavours, carefully selected spices and seasonings that make every meal
              unforgettable.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3 sm:gap-4">
              <Link href="/shop" className={cn(buttonVariants({ variant: "primary", size: "lg" }), "gap-2")}>
                Explore our collection
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/about" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
                Discover our story
              </Link>
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
              {reviewAverage !== null ? (
                <span className="flex items-center gap-2">
                  <RatingStars value={reviewAverage} count={testimonials.length} size={13} />
                </span>
              ) : (
                <span className="text-[12px] font-medium tracking-[0.02em] text-muted-foreground">
                  Loved by home cooks across Ghana
                </span>
              )}
              <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {TRUST_POINTS.map((point, index) => (
                  <li key={point} className="flex items-center gap-2">
                    {index > 0 ? <span className="h-1 w-1 rounded-full bg-primary/40" aria-hidden="true" /> : null}
                    <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>

          <Reveal className="relative mx-auto w-full max-w-[620px] lg:max-w-none" delay={80}>
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] border border-border bg-sand shadow-lift sm:aspect-[5/6]">
              <Image
                src={heroImage}
                alt="A premium arrangement of Melo's spices"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 48vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-forest/35 via-transparent to-transparent" aria-hidden="true" />
              <div className="absolute left-4 top-4 rounded-full border border-white/60 bg-surface/92 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-forest shadow-soft backdrop-blur sm:left-6 sm:top-6">
                Carefully selected
              </div>
            </div>

            <div className="mt-4 grid grid-cols-[1fr_auto] gap-4 sm:absolute sm:-bottom-7 sm:left-6 sm:right-6 sm:mt-0">
              {heroProduct ? (
                <Link
                  href={`/product/${heroProduct.slug}`}
                  className="group flex items-center gap-4 rounded-2xl border border-border bg-surface/96 p-4 shadow-lift backdrop-blur transition-transform duration-300 hover:-translate-y-1"
                >
                  <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-sand">
                      <Image src={heroProductImage} alt="" fill sizes="80px" className="object-cover" />
                    </span>
                  <span className="min-w-0">
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Featured spice</span>
                    <span className="mt-1 block truncate font-display text-[22px] leading-tight text-forest">{heroProduct.name}</span>
                    <span className="mt-2 flex items-center gap-2 text-[13px] font-semibold text-forest">
                      {formatMoney(Number(heroProduct.price))}
                      <ArrowUpRight className="h-3.5 w-3.5 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </span>
                </Link>
              ) : <div />}
              <div className="hidden items-center justify-center rounded-2xl border border-border bg-surface/96 px-6 py-4 text-center shadow-soft backdrop-blur sm:flex">
                <div>
                  <p className="font-display text-2xl text-primary">Pure</p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Flavour first</p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 2 — Shop by category */}
      <section className="bg-surface py-16 lg:py-24">
        <div className="container">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <p className="eyebrow">Shop by category</p>
              <h2 className="mt-3 font-display text-display-md text-forest">Find your flavour.</h2>
              <p className="mt-3 text-[15px] leading-7 text-muted-foreground">
                Explore the shelves, from everyday essentials to bold blends made for memorable meals.
              </p>
            </div>
            <Link href="/categories" className="group inline-flex shrink-0 items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-primary hover:text-primary-700">
              All categories
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>

          <Reveal className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {shelfCategories.map((category, index) => (
              <Link
                key={category.id}
                href={`/category/${category.slug}`}
                className="group relative flex min-h-[340px] overflow-hidden rounded-[1.5rem] border border-border bg-sand"
              >
                {category.imageUrl ? (
                  <Image
                    src={category.imageUrl}
                    alt={category.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
                    className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                    priority={index < 2}
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-forest/80 via-forest/20 to-transparent" aria-hidden="true" />
                <div className="relative z-10 mt-auto w-full p-6 text-white">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/75">{category._count.products} products</p>
                  <h3 className="mt-2 font-display text-[30px] leading-tight">{category.name}</h3>
                  {category.description ? (
                    <p className="mt-2 line-clamp-2 max-w-xs text-[13px] leading-6 text-white/75">{category.description}</p>
                  ) : null}
                  <span className="mt-5 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                    Explore
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </Reveal>
        </div>
      </section>

      {/* 3 — Best sellers */}
      <section className="bg-background py-16 lg:py-24">
        <div className="container">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <p className="eyebrow">Best sellers</p>
              <h2 className="mt-3 font-display text-display-md text-forest">The flavours people come back for.</h2>
              <p className="mt-3 text-[15px] leading-7 text-muted-foreground">
                A considered selection of customer favourites, chosen for aroma, quality, and everyday versatility.
              </p>
            </div>
            <Link href="/best-sellers" className="group inline-flex shrink-0 items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-primary hover:text-primary-700">
              Shop best sellers
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>

          {showcase.length > 0 ? (
            <Reveal className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-7">
              {showcase.map((product, index) => (
                <ProductCard key={product.id} product={product} priority={index < 2} />
              ))}
            </Reveal>
          ) : null}

          <div className="mt-10 flex justify-center">
            <Link href="/shop" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
              Browse the full collection
            </Link>
          </div>
        </div>
      </section>

      {/* 4 — Brand story */}
      <section className="relative overflow-hidden bg-sand py-16 lg:py-24">
        <Reveal className="container relative grid items-center gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
          <div className="relative mx-auto w-full max-w-[540px]">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[1.75rem] border border-border bg-surface shadow-soft">
              <Image
                src="/images/melos/ginger-powder.png"
                alt="Warm spices and botanicals prepared with care"
                fill
                sizes="(max-width: 1024px) 100vw, 45vw"
                className="object-cover"
              />
            </div>
            <div className="absolute -bottom-6 -right-2 w-[44%] overflow-hidden rounded-[1.25rem] border-[6px] border-sand bg-surface shadow-lift sm:-right-6">
              <div className="relative aspect-square">
                <Image
                  src={secondaryCategoryImages.get("ground-spices") ?? "/images/melos/turmeric-mix.png"}
                  alt="Whole spices from the Melo's collection"
                  fill
                  sizes="220px"
                  className="object-cover"
                />
              </div>
            </div>
          </div>

          <div>
            <p className="eyebrow">Our story</p>
            <h2 className="mt-3 font-display text-display-md text-forest">
              Made for kitchens that <span className="italic text-primary">love flavour.</span>
            </h2>
            <div className="mt-6 space-y-4 text-[15px] leading-8 text-muted-foreground">
              <p>
                Melo&apos;s Spices is built around a simple belief: good food deserves ingredients that feel special.
                We bring together beautiful spices and seasonings chosen for aroma, colour, and character.
              </p>
              <p>
                From everyday staples to distinctive blends, every product is selected to help you cook with confidence
                and make meals worth gathering around.
              </p>
              <p className="border-l-2 border-primary/40 pl-5 font-display text-[24px] italic leading-snug text-forest">
                “A little spice. A lot of magic.”
              </p>
            </div>

            <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-border pt-6">
              {[
                [String(categories.length || 7), "Curated categories"],
                ["Premium", "Selection"],
                ["Ghana", "Delivered with care"],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="font-display text-[28px] leading-none text-primary">{value}</dt>
                  <dd className="mt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/about" className={cn(buttonVariants({ variant: "primary" }), "gap-2")}>
                Read our story
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/contact" className={cn(buttonVariants({ variant: "ghost" }), "px-0 text-forest hover:bg-transparent")}> 
                Contact us
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 5 — Featured collection / promotion */}
      <section className="bg-background py-16 lg:py-24">
        <div className="container">
          <div className="overflow-hidden rounded-[2rem] border border-border bg-surface shadow-soft">
            <Reveal className="grid items-stretch lg:grid-cols-[1.05fr_0.95fr]">
              <div className="relative flex flex-col justify-center p-8 sm:p-10 lg:p-14">
                <p className="eyebrow">{primaryPromo ? primaryPromo.name : "Featured collection"}</p>
                <h2 className="mt-4 max-w-xl font-display text-display-md text-forest">
                  {primaryPromo ? "A special reason to restock." : "Bring something beautiful to the table."}
                </h2>
                <p className="mt-4 max-w-lg text-[15px] leading-8 text-muted-foreground">
                  {primaryPromo?.description ?? "Discover a handpicked collection of spices and blends designed to make everyday cooking feel a little more special."}
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link href={primaryPromo?.bannerUrl ?? "/shop"} className={cn(buttonVariants({ variant: "primary", size: "lg" }), "gap-2")}>
                    Shop the collection
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    {primaryPromo ? "Limited time offer" : "Curated for your collection"}
                  </span>
                </div>
              </div>
              <div className="relative min-h-[300px] bg-sand lg:min-h-full">
                <Image
                  src={primaryPromo?.bannerImage ?? "/images/melos/african-calabash.png"}
                  alt={primaryPromo?.name ?? "Featured Melo's Spices collection"}
                  fill
                  sizes="(max-width: 1024px) 100vw, 45vw"
                  className="object-cover"
                />
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 6 — Why choose */}
      <section className="bg-surface py-16 lg:py-24">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow justify-center">Why choose Melo&apos;s Spices</p>
            <h2 className="mt-3 font-display text-display-md text-forest">Thoughtful details in every jar.</h2>
            <p className="mt-3 text-[15px] leading-7 text-muted-foreground">
              A premium spice experience should feel simple, trustworthy, and full of flavour.
            </p>
          </div>
          <Reveal className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {WHY.map((item) => (
              <div key={item.title} className="rounded-[1.5rem] border border-border bg-background p-7 shadow-soft">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary/8 text-primary">
                  <item.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 font-display text-[26px] leading-tight text-forest">{item.title}</h3>
                <p className="mt-3 text-[14px] leading-7 text-muted-foreground">{item.text}</p>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      {/* 7 — Reviews */}
      <section className="bg-background py-16 lg:py-24">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow justify-center">Customer reviews</p>
            <h2 className="mt-3 font-display text-display-md text-forest">Loved in real kitchens.</h2>
            <p className="mt-3 text-[15px] leading-7 text-muted-foreground">
              {testimonials.length > 0
                ? "Real words from customers who cook with Melo's Spices."
                : "Our reviews will appear here as customers share their experience."}
            </p>
          </div>
          {testimonials.length > 0 ? (
            <div className="mx-auto mt-4 max-w-4xl">
              <TestimonialCarousel items={testimonials} />
            </div>
          ) : (
            <div className="mx-auto mt-10 max-w-2xl rounded-[1.5rem] border border-dashed border-border bg-surface px-6 py-12 text-center">
              <p className="font-display text-2xl text-forest">Be the first to share a review.</p>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">Once customers leave approved reviews, they will be featured here.</p>
            </div>
          )}
        </div>
      </section>

      {/* 8 — Newsletter */}
      <section className="bg-sand py-16 lg:py-20">
        <div className="container">
          <div className="grid items-center gap-8 rounded-[2rem] border border-border bg-surface p-8 shadow-soft lg:grid-cols-[1fr_auto] lg:p-12">
            <div className="max-w-xl">
              <p className="eyebrow">Join the table</p>
              <h2 className="mt-3 font-display text-display-sm text-forest">A little flavour, in your inbox.</h2>
              <p className="mt-3 text-[15px] leading-7 text-muted-foreground">
                Get new arrivals, recipes, and occasional offers from Melo&apos;s Spices.
              </p>
            </div>
            <div className="w-full lg:w-[440px]">
              <NewsletterForm />
              <p className="mt-3 text-[11px] leading-6 text-muted-foreground">
                By subscribing you agree to our{" "}
                <Link href="/policies/privacy" className="underline underline-offset-2 hover:text-primary">privacy policy</Link>.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 9 — Trust strip */}
      <section className="border-t border-border bg-background py-8">
        <div className="container grid gap-4 text-sm text-muted-foreground sm:grid-cols-3">
          {[
            { icon: Package, text: "Carefully packed for freshness" },
            { icon: ShieldCheck, text: "Secure checkout with Paystack" },
            { icon: Truck, text: "Reliable delivery across Ghana" },
          ].map((item) => (
            <div key={item.text} className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/8 text-primary">
                <item.icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-medium text-forest">{item.text}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
