import "server-only";
import { Prisma } from "@prisma/client";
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

const cardInclude = {
  images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }] as const },
  category: { select: { name: true, slug: true } },
  variants: {
    where: { isActive: true },
    orderBy: { price: "asc" },
    include: { inventory: true },
  },
  tags: { select: { name: true, slug: true } },
} satisfies Prisma.ProductInclude;

type CardProduct = Prisma.ProductGetPayload<{ include: typeof cardInclude }>;

function toCard(product: CardProduct): ProductCardData {
  const variants = product.variants;
  const cheapest = variants[0];
  const inStock = variants.some(
    (variant) => (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0) > 0,
  );
  const compareAt = product.compareAtPrice ?? cheapest?.compareAtPrice ?? null;
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    shortDescription: product.shortDescription,
    imageUrl: product.images[0]?.url ?? null,
    hoverImageUrl: product.images[1]?.url ?? null,
    variantId: cheapest?.id ?? null,
    variantName: cheapest?.name ?? null,
    price: (cheapest?.price ?? product.basePrice).toString(),
    compareAtPrice: compareAt ? compareAt.toString() : null,
    ratingAverage: Number(product.ratingAverage),
    ratingCount: product.ratingCount,
    soldCount: product.soldCount,
    isBestSeller: product.isBestSeller,
    isFeatured: product.isFeatured,
    categoryName: product.category.name,
    categorySlug: product.category.slug,
    inStock,
    tags: product.tags.map((tag) => tag.name),
  };
}

export async function getCategories() {
  return db.productCategory.findMany({
    where: { isActive: true, deletedAt: null },
    orderBy: [{ position: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: { where: { status: "ACTIVE", deletedAt: null } } } } },
  });
}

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

  const where: Prisma.ProductWhereInput = {
    status: "ACTIVE",
    deletedAt: null,
  };

  if (filters.category) where.category = { slug: filters.category, isActive: true };
  if (filters.q) {
    const term = filters.q.trim();
    if (term) {
      where.OR = [
        { name: { contains: term, mode: "insensitive" } },
        { shortDescription: { contains: term, mode: "insensitive" } },
        { description: { contains: term, mode: "insensitive" } },
        { tags: { some: { name: { contains: term, mode: "insensitive" } } } },
        { category: { name: { contains: term, mode: "insensitive" } } },
      ];
    }
  }
  if (filters.tag) where.tags = { some: { slug: filters.tag } };
  if (filters.bestSeller) where.isBestSeller = true;
  if (filters.featured) where.isFeatured = true;
  if (filters.newArrivals) {
    where.createdAt = { gte: new Date(Date.now() - 1000 * 60 * 60 * 24 * 90) };
  }
  if (filters.offers) {
    where.OR = [
      ...((where.OR as Prisma.ProductWhereInput[]) ?? []),
      { compareAtPrice: { not: null } },
      { variants: { some: { isActive: true, compareAtPrice: { not: null } } } },
    ];
  }
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const price: Prisma.DecimalFilter = {};
    if (filters.minPrice !== undefined) price.gte = filters.minPrice;
    if (filters.maxPrice !== undefined) price.lte = filters.maxPrice;
    where.variants = { some: { isActive: true, price } };
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput[] = (() => {
    switch (filters.sort) {
      case "price-asc":
        return [{ basePrice: "asc" }];
      case "price-desc":
        return [{ basePrice: "desc" }];
      case "popular":
        return [{ soldCount: "desc" }];
      case "rating":
        return [{ ratingAverage: "desc" }, { ratingCount: "desc" }];
      default:
        return [{ createdAt: "desc" }];
    }
  })();

  const [total, records] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      include: cardInclude,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    products: records.map(toCard),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getFeaturedProducts(limit = 4) {
  const records = await db.product.findMany({
    where: { status: "ACTIVE", deletedAt: null, isFeatured: true },
    include: cardInclude,
    orderBy: [{ soldCount: "desc" }],
    take: limit,
  });
  return records.map(toCard);
}

export async function getBestSellers(limit = 4) {
  const records = await db.product.findMany({
    where: { status: "ACTIVE", deletedAt: null, isBestSeller: true },
    include: cardInclude,
    orderBy: [{ soldCount: "desc" }],
    take: limit,
  });
  return records.map(toCard);
}

export async function getNewArrivals(limit = 4) {
  const records = await db.product.findMany({
    where: { status: "ACTIVE", deletedAt: null },
    include: cardInclude,
    orderBy: [{ createdAt: "desc" }],
    take: limit,
  });
  return records.map(toCard);
}

export async function getProductsBySlugs(slugs: string[]) {
  if (slugs.length === 0) return [];
  const records = await db.product.findMany({
    where: { slug: { in: slugs }, status: "ACTIVE", deletedAt: null },
    include: cardInclude,
  });
  return records.map(toCard);
}

export async function getProductsByIds(ids: string[]) {
  if (ids.length === 0) return [];
  const records = await db.product.findMany({
    where: { id: { in: ids }, status: "ACTIVE", deletedAt: null },
    include: cardInclude,
  });
  return records.map(toCard);
}

export async function getProductBySlug(slug: string) {
  const product = await db.product.findUnique({
    where: { slug },
    include: {
      category: true,
      images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }] },
      tags: true,
      variants: {
        where: { isActive: true },
        orderBy: [{ isDefault: "desc" }, { price: "asc" }],
        include: { inventory: true },
      },
      reviews: {
        where: { status: "APPROVED", deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 12,
        include: { user: { select: { name: true } } },
      },
    },
  });
  if (!product || product.status !== "ACTIVE" || product.deletedAt) return null;
  return product;
}

export async function getRelatedProducts(productId: string, categoryId: string, limit = 4) {
  const records = await db.product.findMany({
    where: {
      status: "ACTIVE",
      deletedAt: null,
      categoryId,
      id: { not: productId },
    },
    include: cardInclude,
    orderBy: { soldCount: "desc" },
    take: limit,
  });
  return records.map(toCard);
}

export async function getFacets() {
  const [tags, priceRange] = await Promise.all([
    db.productTag.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { products: true } } },
    }),
    db.productVariant.aggregate({
      where: { isActive: true, product: { status: "ACTIVE", deletedAt: null } },
      _min: { price: true },
      _max: { price: true },
    }),
  ]);

  return {
    tags: tags.map((tag) => ({ name: tag.name, slug: tag.slug, count: tag._count.products })),
    minPrice: priceRange._min.price ? Number(roundMoney(priceRange._min.price)) : 0,
    maxPrice: priceRange._max.price ? Math.ceil(Number(priceRange._max.price)) : 500,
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
    price: Prisma.Decimal;
    compareAtPrice: Prisma.Decimal | null;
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
