import Link from "next/link";
import Image from "next/image";
import { Star } from "lucide-react";
import type { ProductCardData } from "@/lib/catalogue";
import { formatMoney, cn } from "@/lib/utils";
import { QuickAddButton } from "@/components/storefront/quick-add-button";

export function RatingStars({
  value,
  count,
  size = 14,
  className,
}: {
  value: number;
  count?: number;
  size?: number;
  className?: string;
}) {
  const rounded = Math.round(value);
  return (
    <span className={cn("inline-flex items-center gap-1 text-muted-foreground", className)}>
      <span className="flex" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            width={size}
            height={size}
            className={star <= rounded ? "fill-accent text-accent" : "fill-line text-line"}
          />
        ))}
      </span>
      <span className="text-[12px] font-medium tabular-nums">
        {value.toFixed(1)}
        {typeof count === "number" ? ` (${count})` : ""}
      </span>
      <span className="sr-only">
        Rated {value.toFixed(1)} out of 5{typeof count === "number" ? ` from ${count} reviews` : ""}
      </span>
    </span>
  );
}

export function Price({
  value,
  compareAt,
  size = "md",
  className,
}: {
  value: string | number;
  compareAt?: string | number | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const styles = {
    sm: "text-sm",
    md: "text-[16px]",
    lg: "text-2xl",
  }[size];
  const hasCompare = compareAt !== null && compareAt !== undefined && Number(compareAt) > Number(value);
  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5", className)}>
      <span className={cn("font-semibold text-primary", styles)}>{formatMoney(Number(value))}</span>
      {hasCompare ? (
        <span className="text-xs text-muted-foreground line-through">{formatMoney(Number(compareAt))}</span>
      ) : null}
    </span>
  );
}

export function ProductCard({
  product,
  priority = false,
}: {
  product: ProductCardData;
  priority?: boolean;
}) {
  const discount =
    product.compareAtPrice && Number(product.compareAtPrice) > Number(product.price)
      ? Math.round(((Number(product.compareAtPrice) - Number(product.price)) / Number(product.compareAtPrice)) * 100)
      : null;

  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-border/70 bg-sand transition-shadow duration-500 group-hover:shadow-lift">
        <Link href={`/product/${product.slug}`} className="absolute inset-0 z-10" aria-label={product.name} />
        {product.imageUrl ? (
          <>
            <Image
              src={product.imageUrl}
              alt={product.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
              priority={priority}
            />
            {product.hoverImageUrl ? (
              <Image
                src={product.hoverImageUrl}
                alt=""
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                loading="lazy"
                quality={70}
              />
            ) : null}
          </>
        ) : (
          <div className="flex h-full items-center justify-center font-display text-2xl text-forest/30">
            Melo&apos;s
          </div>
        )}

        <div className="absolute left-3 top-3 z-20 flex flex-col items-start gap-1.5">
          {discount ? (
            <span className="rounded-full bg-surface/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-primary shadow-sm backdrop-blur">
              Save {discount}%
            </span>
          ) : null}
          {product.isBestSeller ? (
            <span className="rounded-full bg-forest px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-cream shadow-sm">
              Best seller
            </span>
          ) : null}
          {!product.inStock ? (
            <span className="rounded-full bg-surface/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-forest shadow-sm backdrop-blur">
              Sold out
            </span>
          ) : null}
        </div>

        {product.inStock && product.variantId ? (
          <div className="absolute inset-x-3 bottom-3 z-20 translate-y-0 opacity-100 transition-all duration-300 lg:translate-y-2 lg:opacity-0 lg:group-hover:translate-y-0 lg:group-hover:opacity-100 lg:focus-within:translate-y-0 lg:focus-within:opacity-100">
            <QuickAddButton variantId={product.variantId} name={product.name} label="Add to cart" />
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col pt-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {product.categoryName}
        </p>
        <h3 className="mt-1.5 font-sans text-[16px] font-semibold leading-snug text-forest">
          <Link href={`/product/${product.slug}`} className="transition-colors hover:text-primary">
            {product.name}
          </Link>
        </h3>
        {product.shortDescription ? (
          <p className="mt-1.5 line-clamp-2 text-[13px] leading-6 text-muted-foreground">{product.shortDescription}</p>
        ) : null}
        <div className="mt-auto pt-3">
          <RatingStars value={product.ratingAverage} count={product.ratingCount} size={11} className="min-w-0" />
          <div className="mt-2 flex items-center justify-between gap-2">
            <Price value={product.price} compareAt={product.compareAtPrice} className="min-w-0" />
            {product.inStock ? (
              <span className="text-[11px] font-medium text-muted-foreground">In stock</span>
            ) : (
              <span className="text-[11px] font-medium text-muted-foreground">Unavailable</span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
