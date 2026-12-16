import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Leaf, PackageCheck, ShieldCheck } from "lucide-react";
import { getProductBySlug, getRelatedProducts, variantsForDisplay } from "@/lib/catalogue";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ProductGallery } from "@/components/storefront/product-gallery";
import { ProductPurchase } from "@/components/storefront/product-purchase";
import { ProductCard, RatingStars } from "@/components/storefront/product-card";
import { ReviewForm } from "@/components/storefront/review-form";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";
import { SectionHeading } from "@/components/storefront/section-heading";
import { formatDate } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found" };

  return {
    title: product.seoTitle || product.name,
    description:
      product.seoDescription ||
      product.shortDescription ||
      product.description.slice(0, 155),
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      title: product.name,
      description: product.shortDescription ?? product.description.slice(0, 155),
      images: product.images[0]?.url ? [{ url: product.images[0].url }] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const user = await getCurrentUser();
  const [related, wishlist] = await Promise.all([
    getRelatedProducts(product.id, product.categoryId, 4),
    user
      ? db.orm.public.WishlistItem.where({ productId: product.id })
          .where((wi) => wi.wishlist.some({ userId: user.id }))
          .select("id")
          .first()
      : null,
  ]);

  const variants = variantsForDisplay(product.variants);
  const defaultVariant = variants.find((variant) => variant.isDefault) ?? variants[0] ?? null;
  const totalAvailable = variants.reduce((sum, variant) => sum + variant.available, 0);
  const canReview = Boolean(user);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: product.images.map((image) => image.url),
    description: product.shortDescription ?? product.description,
    sku: product.sku,
    brand: { "@type": "Brand", name: product.brand },
    category: product.category.name,
    aggregateRating:
      product.ratingCount > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: Number(product.ratingAverage),
            reviewCount: product.ratingCount,
          }
        : undefined,
    offers: variants.map((variant) => ({
      "@type": "Offer",
      name: variant.name,
      price: variant.price,
      priceCurrency: "GHS",
      availability:
        variant.available > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `/product/${product.slug}`,
    })),
  };

  return (
    <div className="container py-8 lg:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <Breadcrumbs
        items={[
          { label: "Shop", href: "/shop" },
          { label: product.category.name, href: `/category/${product.category.slug}` },
          { label: product.name },
        ]}
      />

      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-14">
        <ProductGallery
          images={product.images}
          productName={product.name}
        />

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/category/${product.category.slug}`}
              className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary hover:underline"
            >
              {product.category.name}
            </Link>
            {product.isBestSeller ? (
              <span className="rounded-full bg-sand px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-forest">
                Best seller
              </span>
            ) : null}
            {totalAvailable === 0 ? (
              <span className="rounded-full bg-forest/8 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-forest">
                Sold out
              </span>
            ) : null}
          </div>

          <h1 className="mt-4 font-display text-display-md text-forest">
            {product.name}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-4">
            <RatingStars value={Number(product.ratingAverage)} count={product.ratingCount} size={15} />
            <a href="#reviews" className="text-xs text-muted-foreground underline-offset-2 hover:text-primary hover:underline">
              Read reviews
            </a>
          </div>

          {product.shortDescription ? (
            <p className="mt-5 max-w-xl text-[15px] leading-8 text-muted-foreground">{product.shortDescription}</p>
          ) : null}

          <div className="mt-6">
            <ProductPurchase
              productId={product.id}
              productName={product.name}
              variants={variants}
              initialVariantId={defaultVariant?.id ?? null}
              wishlisted={Boolean(wishlist)}
              authenticated={Boolean(user)}
            />
          </div>

          <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-4 border-t border-border pt-6 text-[13px]">
            <div>
              <dt className="text-muted-foreground">Origin</dt>
              <dd className="mt-1 font-medium text-forest">{product.countryOfOrigin}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Net weight</dt>
              <dd className="mt-1 font-medium text-forest">{product.netWeight ?? "See options"}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-muted-foreground">Ingredients</dt>
              <dd className="mt-1 font-medium leading-6 text-forest">{product.ingredients ?? "See pack"}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-muted-foreground">SKU</dt>
              <dd className="mt-1 font-mono text-xs text-muted-foreground">{product.sku}</dd>
            </div>
          </dl>

          <ul className="mt-6 grid gap-3 border-t border-border pt-5 sm:grid-cols-3">
            {[
              { icon: Leaf, label: "No fillers or additives" },
              { icon: PackageCheck, label: "Packed in small batches" },
              { icon: ShieldCheck, label: "Secure Paystack checkout" },
            ].map((item) => (
              <li key={item.label} className="flex items-center gap-2.5 text-[12px] text-muted-foreground">
                <item.icon className="h-4 w-4 shrink-0 text-primary" />
                {item.label}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-16 grid gap-10 border-t border-border pt-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="eyebrow">Product details</p>
          <h2 className="mt-3 font-display text-display-sm text-forest">About this spice</h2>
          <div className="prose-spice mt-4 whitespace-pre-line">{product.description}</div>

          {product.tags.length > 0 ? (
            <div className="mt-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Notes</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {product.tags.map((tag) => (
                  <Link
                    key={tag.id}
                    href={`/shop?tag=${tag.slug}`}
                    className="rounded-full border border-border bg-surface px-3 py-1 text-[11px] text-muted-foreground hover:border-primary/30 hover:text-forest"
                  >
                    {tag.name}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <aside className="rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft">
          <p className="font-display text-[28px] text-forest">How to store it</p>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Keep the jar sealed, away from direct sunlight and the heat of the stove. Whole spices hold
            their aroma for 18–24 months; ground spices are best used within 6–12 months of opening.
          </p>
          <p className="mt-4 text-sm leading-7 text-muted-foreground">
            Questions about a blend or an allergy?{" "}
            <Link href="/contact" className="font-medium text-primary underline underline-offset-2">
              Talk to our team
            </Link>.
          </p>
        </aside>
      </div>

      <section id="reviews" className="mt-14 border-t border-border pt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Reviews</p>
            <h2 className="mt-2 font-display text-2xl text-forest">
              {product.ratingCount > 0
                ? `${Number(product.ratingAverage).toFixed(1)} out of 5 from ${product.ratingCount} review${product.ratingCount === 1 ? "" : "s"}`
                : "Be the first to review"}
            </h2>
          </div>
          <RatingStars value={Number(product.ratingAverage)} count={product.ratingCount} size={16} />
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-4">
            {product.reviews.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border bg-surface/60 px-5 py-8 text-sm text-muted-foreground">
                No approved reviews yet. If you have cooked with this spice, we would love to hear how it
                went.
              </p>
            ) : (
              product.reviews.map((review) => (
                <article key={review.id} className="rounded-2xl border border-border bg-surface p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <RatingStars value={review.rating} size={13} />
                    <span className="text-[11px] text-muted-foreground">{formatDate(review.createdAt)}</span>
                  </div>
                  {review.title ? (
                    <h3 className="mt-2 font-display text-lg text-forest">{review.title}</h3>
                  ) : null}
                  <p className="mt-1.5 text-sm leading-7 text-forest">{review.body}</p>
                  <p className="mt-3 text-xs text-muted-foreground">
                    {review.user?.name ?? "Customer"}
                    {review.isVerifiedPurchase ? " · Verified purchase" : ""}
                  </p>
                </article>
              ))
            )}
          </div>

          <div>
            {canReview ? (
              <ReviewForm productId={product.id} />
            ) : (
              <div className="rounded-2xl border border-border bg-surface p-5 text-sm text-muted-foreground">
                <p className="font-display text-lg text-forest">Bought this before?</p>
                <p className="mt-1.5 leading-7">
                  <Link href={`/login?next=/product/${product.slug}`} className="text-primary underline underline-offset-2">
                    Sign in
                  </Link>{" "}
                  to leave a review. Reviews are moderated before publishing.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {related.length > 0 ? (
        <section className="mt-14 border-t border-border pt-10">
          <SectionHeading
            eyebrow="Goes well with"
            title="More from the same shelf"
            href={`/category/${product.category.slug}`}
            linkLabel={`All ${product.category.name.toLowerCase()}`}
          />
          <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-9 lg:grid-cols-4 lg:gap-x-6">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}

      <div className="mt-10">
        <Link
          href="/shop"
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          Back to all spices <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
