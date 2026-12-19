import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { and, or } from "@prisma/orm-postgres/orm-client";
import { db } from "@/lib/db";
import { SHOP_PAGE_SIZE } from "@/lib/constants";
import { roundMoney } from "@/lib/money";

export interface ProductCardData {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  imageUrl: string | null;
  hoverImageUrl: string | null;
  variantId: string | null;
  variantName: string | null;
  price: string;
  compareAtPrice: string | null;
  ratingAverage: number;
  ratingCount: number;
  soldCount: number;
  isBestSeller: boolean;
  isFeatured: boolean;
  categoryName: string;
  categorySlug: string;
  inStock: boolean;
  tags: string[];
}

interface CardRow {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  basePrice: string;
  compareAtPrice: string | null;
  ratingAverage: string;
  ratingCount: number;
  soldCount: number;
  isBestSeller: boolean;
  isFeatured: boolean;
  images: { url: string; isPrimary: boolean; position: number }[];
  category: { name: string; slug: string } | null;
  variants: {
    id: string;
    name: string;
    price: string;
    compareAtPrice: string | null;
    inventory: { quantity: number; reserved: number } | null;
  }[];
  tags: { name: string; slug: string }[];
}

function sortImages<T extends { isPrimary: boolean; position: number }>(images: T[]): T[] {
  return [...images].sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
    return a.position - b.position;
  });
}

function toCard(product: CardRow): ProductCardData {
  const variants = product.variants;
  const cheapest = variants[0];
  const inStock = variants.some(
    (variant) => (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0) > 0,
  );
  const compareAt = product.compareAtPrice ?? cheapest?.compareAtPrice ?? null;
  const images = sortImages(product.images);
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    shortDescription: product.shortDescription,
    imageUrl: images[0]?.url ?? null,
    hoverImageUrl: images[1]?.url ?? null,
    variantId: cheapest?.id ?? null,
    variantName: cheapest?.name ?? null,
    price: (cheapest?.price ?? product.basePrice).toString(),
    compareAtPrice: compareAt ? compareAt.toString() : null,
    ratingAverage: Number(product.ratingAverage),
    ratingCount: product.ratingCount,
    soldCount: product.soldCount,
    isBestSeller: product.isBestSeller,
    isFeatured: product.isFeatured,
    categoryName: product.category?.name ?? "Uncategorised",
    categorySlug: product.category?.slug ?? "",
    inStock,
    tags: product.tags.map((tag) => tag.name),
  };
}

const loadCategories = unstable_cache(
  async () => {
    const rows = await db.orm.public.ProductCategory.where({ isActive: true, deletedAt: null })
      .orderBy([(c) => c.position.asc(), (c) => c.name.asc()])
      .include("products", (p) => p.where({ status: "ACTIVE", deletedAt: null }).count())
      .all();
    return rows.map((category) => ({
      ...category,
      _count: { products: category.products },
    }));
  },
  ["categories-active"],
  { tags: ["categories"], revalidate: 300 },
);

export const getCategories = cache(async () => loadCategories());

export interface ProductFilters {
  q?: string;
  category?: string;
  tag?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
  page?: number;
  pageSize?: number;
  offers?: boolean;
  bestSeller?: boolean;
  featured?: boolean;
  newArrivals?: boolean;
}

export async function listProducts(filters: ProductFilters) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(48, filters.pageSize ?? SHOP_PAGE_SIZE);

  let base = db.orm.public.Product.where({ status: "ACTIVE", deletedAt: null });

  if (filters.category) {
    base = base.where((p) => p.category.some({ slug: filters.category!, isActive: true }));
  }
  if (filters.q) {
    const term = filters.q.trim();
    if (term) {
      const pattern = `%${term}%`;
      base = base.where((p) =>
        or(
          p.name.ilike(pattern),
          p.shortDescription.ilike(pattern),
          p.description.ilike(pattern),
          p.tags.some((t) => t.name.ilike(pattern)),
          p.category.some((c) => c.name.ilike(pattern)),
        ),
      );
    }
  }
  if (filters.tag) {
    base = base.where((p) => p.tags.some({ slug: filters.tag! }));
  }
  if (filters.bestSeller) base = base.where({ isBestSeller: true });
  if (filters.featured) base = base.where({ isFeatured: true });
  if (filters.newArrivals) {
    const since = new Date(Date.now() - 1000 * 60 * 60 * 24 * 90);
    base = base.where((p) => p.createdAt.gte(since));
  }
  if (filters.offers) {
    base = base.where((p) =>
      or(
        p.compareAtPrice.isNotNull(),
        p.variants.some((v) => and(v.isActive.eq(true), v.compareAtPrice.isNotNull())),
      ),
    );
  }
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const min = filters.minPrice;
    const max = filters.maxPrice;
    base = base.where((p) =>
      p.variants.some((v) => {
        const conditions = [v.isActive.eq(true)];
        if (min !== undefined) conditions.push(v.price.gte(String(min)));
        if (max !== undefined) conditions.push(v.price.lte(String(max)));
        return and(...conditions);
      }),
    );
  }

  const filtered = base;

  const recordsPromise = (() => {
    const withIncludes = filtered
      .include("images", (i) => i.orderBy((img) => img.position.asc()))
      .include("category", (c) => c.select("name", "slug"))
      .include("variants", (v) =>
        v.where({ isActive: true }).orderBy((x) => x.price.asc()).include("inventory"),
      )
      .include("tags", (t) => t.select("name", "slug"));
    const offset = (page - 1) * pageSize;
    switch (filters.sort) {
      case "price-asc":
        return withIncludes.orderBy((p) => p.basePrice.asc()).offset(offset).limit(pageSize).all();
      case "price-desc":
        return withIncludes.orderBy((p) => p.basePrice.desc()).offset(offset).limit(pageSize).all();
      case "popular":
        return withIncludes.orderBy((p) => p.soldCount.desc()).offset(offset).limit(pageSize).all();
      case "rating":
        return withIncludes
          .orderBy([(p) => p.ratingAverage.desc(), (p) => p.ratingCount.desc()])
          .offset(offset)
          .limit(pageSize)
          .all();
      default:
        return withIncludes.orderBy((p) => p.createdAt.desc()).offset(offset).limit(pageSize).all();
    }
  })();

  const [aggregate, records] = await Promise.all([
    filtered.aggregate((a) => ({ count: a.count() })),
    recordsPromise,
  ]);
  const total = aggregate.count;

  return {
    products: records.map(toCard),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getFeaturedProducts(limit = 4) {
  const records = await db.orm.public.Product.where({
    status: "ACTIVE",
    deletedAt: null,
    isFeatured: true,
  })
    .include("images", (i) => i.orderBy((img) => img.position.asc()))
    .include("category", (c) => c.select("name", "slug"))
    .include("variants", (v) =>
      v.where({ isActive: true }).orderBy((x) => x.price.asc()).include("inventory"),
    )
    .include("tags", (t) => t.select("name", "slug"))
    .orderBy((p) => p.soldCount.desc())
    .limit(limit)
    .all();
  return records.map(toCard);
}

export async function getBestSellers(limit = 4) {
  const records = await db.orm.public.Product.where({
    status: "ACTIVE",
    deletedAt: null,
    isBestSeller: true,
  })
    .include("images", (i) => i.orderBy((img) => img.position.asc()))
    .include("category", (c) => c.select("name", "slug"))
    .include("variants", (v) =>
      v.where({ isActive: true }).orderBy((x) => x.price.asc()).include("inventory"),
    )
    .include("tags", (t) => t.select("name", "slug"))
    .orderBy((p) => p.soldCount.desc())
    .limit(limit)
    .all();
  return records.map(toCard);
}

export async function getNewArrivals(limit = 4) {
  const records = await db.orm.public.Product.where({ status: "ACTIVE", deletedAt: null })
    .include("images", (i) => i.orderBy((img) => img.position.asc()))
    .include("category", (c) => c.select("name", "slug"))
    .include("variants", (v) =>
      v.where({ isActive: true }).orderBy((x) => x.price.asc()).include("inventory"),
    )
    .include("tags", (t) => t.select("name", "slug"))
    .orderBy((p) => p.createdAt.desc())
    .limit(limit)
    .all();
  return records.map(toCard);
}

export async function getProductsBySlugs(slugs: string[]) {
  if (slugs.length === 0) return [];
  const records = await db.orm.public.Product.where((p) => p.slug.in(slugs))
    .where({ status: "ACTIVE", deletedAt: null })
    .include("images", (i) => i.orderBy((img) => img.position.asc()))
    .include("category", (c) => c.select("name", "slug"))
    .include("variants", (v) =>
      v.where({ isActive: true }).orderBy((x) => x.price.asc()).include("inventory"),
    )
    .include("tags", (t) => t.select("name", "slug"))
    .all();
  return records.map(toCard);
}

export async function getProductsByIds(ids: string[]) {
  if (ids.length === 0) return [];
  const records = await db.orm.public.Product.where((p) => p.id.in(ids))
    .where({ status: "ACTIVE", deletedAt: null })
    .include("images", (i) => i.orderBy((img) => img.position.asc()))
    .include("category", (c) => c.select("name", "slug"))
    .include("variants", (v) =>
      v.where({ isActive: true }).orderBy((x) => x.price.asc()).include("inventory"),
    )
    .include("tags", (t) => t.select("name", "slug"))
    .all();
  return records.map(toCard);
}

export const getProductBySlug = cache(async (slug: string) => {
  const product = await db.orm.public.Product.where({ slug })
    .include("category")
    .include("images", (i) => i.orderBy((img) => img.position.asc()))
    .include("tags")
    .include("variants", (v) =>
      v.where({ isActive: true }).orderBy((x) => x.price.asc()).include("inventory"),
    )
    .include("reviews", (r) =>
      r.where({ status: "APPROVED", deletedAt: null }).orderBy((x) => x.createdAt.desc()).limit(12).include("user", (u) => u.select("name")),
    )
    .first();
  if (!product || product.status !== "ACTIVE" || product.deletedAt) return null;
  return { ...product, images: sortImages(product.images) };
});

export async function getRelatedProducts(productId: string, categoryId: string, limit = 4) {
  const records = await db.orm.public.Product.where({
    status: "ACTIVE",
    deletedAt: null,
    categoryId,
  })
    .where((p) => p.id.neq(productId))
    .include("images", (i) => i.orderBy((img) => img.position.asc()))
    .include("category", (c) => c.select("name", "slug"))
    .include("variants", (v) =>
      v.where({ isActive: true }).orderBy((x) => x.price.asc()).include("inventory"),
    )
    .include("tags", (t) => t.select("name", "slug"))
    .orderBy((p) => p.soldCount.desc())
    .limit(limit)
    .all();
  return records.map(toCard);
}

export async function getFacets() {
  const [tags, priceRange] = await Promise.all([
    db.orm.public.ProductTag.orderBy((t) => t.name.asc())
      .include("products", (p) => p.count())
      .all(),
    db.orm.public.ProductVariant.where({ isActive: true }).where((v) =>
      v.product.some({ status: "ACTIVE", deletedAt: null }),
    ).aggregate((a) => ({ min: a.min("price"), max: a.max("price") })),
  ]);

  return {
    tags: tags.map((tag) => ({ name: tag.name, slug: tag.slug, count: tag.products })),
    minPrice: priceRange.min ? Number(roundMoney(priceRange.min)) : 0,
    maxPrice: priceRange.max ? Math.ceil(Number(priceRange.max)) : 500,
  };
}

export function computePriceBounds(min: number, max: number) {
  const floor = Math.max(0, Math.floor(min));
  const ceil = Math.max(floor + 1, Math.ceil(max));
  return { min: floor, max: ceil };
}

export function variantsForDisplay(
  variants: Array<{
    id: string;
    name: string;
    sku: string;
    price: string;
    compareAtPrice: string | null;
    isDefault: boolean;
    inventory: { quantity: number; reserved: number; lowStockThreshold: number } | null;
  }>,
) {
  return variants.map((variant) => {
    const available = Math.max(0, (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0));
    return {
      id: variant.id,
      name: variant.name,
      sku: variant.sku,
      price: variant.price.toString(),
      compareAtPrice: variant.compareAtPrice?.toString() ?? null,
      isDefault: variant.isDefault,
      available,
      lowStock: available > 0 && available <= (variant.inventory?.lowStockThreshold ?? 10),
    };
  });
}
