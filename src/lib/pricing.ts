import "server-only";
import Decimal from "decimal.js";
import { or } from "@prisma/orm-postgres/orm-client";
import { db } from "@/lib/db";
import { getStoreSettings } from "@/lib/store-settings";
import { AppError, conflict, notFound } from "@/lib/errors";
import { calculateDiscount, calculateTax, decimal, roundMoney } from "@/lib/money";
import type { CartLine } from "@/lib/cart";
import type { SessionUser } from "@/lib/auth/session";

export interface Quote {
  items: CartLine[];
  subtotal: string;
  discount: string;
  shipping: string;
  tax: string;
  taxRate: string;
  total: string;
  coupon: {
    id: string;
    code: string;
    description: string | null;
    discount: string;
  } | null;
  shippingMethod: {
    id: string;
    name: string;
    code: string;
    price: string;
    minDays: number;
    maxDays: number;
    isPickup: boolean;
  };
  freeShippingApplied: boolean;
  freeShippingRemaining: string | null;
}

export interface QuoteInput {
  user: SessionUser | null;
  items: CartLine[];
  region: string;
  shippingMethodId: string;
  couponCode?: string | null;
}

function zoneCoversRegion(
  zone: {
    regions: readonly (string | null)[] | null;
    countries: readonly (string | null)[] | null;
  } | null,
  region: string,
): boolean {
  if (!zone) return false;
  const countries = zone.countries ?? [];
  const regions = zone.regions ?? [];
  const countryOk = countries.length === 0 || countries.includes("Ghana");
  if (!countryOk) return false;
  return regions.includes(region) || regions.includes("*");
}

export async function getShippingOptions(region: string) {
  const methods = await db.orm.public.ShippingMethod.where({ isActive: true })
    .include("zone")
    .orderBy([(m) => m.price.asc(), (m) => m.name.asc()])
    .all();
  return methods
    .filter((method) => zoneCoversRegion(method.zone, region))
    .map((method) => ({
      id: method.id,
      name: method.name,
      code: method.code,
      description: method.description,
      price: method.price.toString(),
      minDays: method.minDays,
      maxDays: method.maxDays,
      isPickup: method.isPickup,
    }));
}

async function resolveCoupon(code: string, user: SessionUser | null, items: CartLine[], subtotal: Decimal) {
  const coupon = await db.orm.public.Coupon.where({ code: code.trim().toUpperCase() }).first();
  const now = new Date();

  if (!coupon || coupon.deletedAt || !coupon.isActive) {
    throw new AppError("That coupon code is not valid.", { status: 422, code: "COUPON_INVALID" });
  }
  if (coupon.startsAt.getTime() > now.getTime()) {
    throw new AppError("That coupon is not active yet.", { status: 422, code: "COUPON_INACTIVE" });
  }
  if (coupon.endsAt && coupon.endsAt.getTime() < now.getTime()) {
    throw new AppError("That coupon has expired.", { status: 422, code: "COUPON_EXPIRED" });
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    throw new AppError("That coupon has reached its usage limit.", { status: 422, code: "COUPON_LIMIT" });
  }
  if (coupon.minOrderAmount && subtotal.lessThan(coupon.minOrderAmount)) {
    throw new AppError(
      `This coupon needs a minimum order of GHS ${decimal(coupon.minOrderAmount).toFixed(2)}.`,
      { status: 422, code: "COUPON_MINIMUM" },
    );
  }

  if (user) {
    const used = await db.orm.public.CouponUsage.where({ couponId: coupon.id, userId: user.id }).aggregate(
      (a) => ({ count: a.count() }),
    );
    if (used.count >= coupon.perUserLimit) {
      throw new AppError("You have already used that coupon.", { status: 422, code: "COUPON_USED" });
    }
  }

  const eligibleSubtotal = (() => {
    if (coupon.scope === "PRODUCT") {
      if (!coupon.appliesToProductId) return roundMoney(0);
      return items
        .filter((item) => item.productId === coupon.appliesToProductId)
        .reduce((sum, item) => sum.plus(item.lineTotal), roundMoney(0));
    }
    if (coupon.scope === "CATEGORY") {
      if (!coupon.appliesToCategoryId) return roundMoney(0);
      return items
        .filter((item) => item.categoryId === coupon.appliesToCategoryId)
        .reduce((sum, item) => sum.plus(item.lineTotal), roundMoney(0));
    }
    return subtotal;
  })();

  if (eligibleSubtotal.lessThanOrEqualTo(0)) {
    throw new AppError("That coupon does not apply to the items in your cart.", {
      status: 422,
      code: "COUPON_NOT_APPLICABLE",
    });
  }

  const discount = calculateDiscount(
    {
      type: coupon.type,
      value: coupon.value,
      scope: coupon.scope,
      minOrderAmount: coupon.minOrderAmount,
      maxDiscountAmount: coupon.maxDiscountAmount,
    },
    subtotal,
    eligibleSubtotal,
  );

  return {
    coupon,
    discount,
    public: {
      id: coupon.id,
      code: coupon.code,
      description: coupon.description,
      discount: discount.toString(),
    },
  };
}

export async function quoteCart(input: QuoteInput): Promise<Quote> {
  const { user, items, region, shippingMethodId } = input;
  if (items.length === 0) throw conflict("Your cart is empty.");

  const purchasable = items.filter((item) => item.quantity > 0 && !item.isShort);
  if (purchasable.length !== items.length) {
    throw conflict("Some items in your cart are no longer available in the requested quantity.");
  }

  const method = await db.orm.public.ShippingMethod.where({ id: shippingMethodId })
    .include("zone")
    .first();
  if (!method || !method.isActive) throw notFound("That delivery method is unavailable.");
  if (!zoneCoversRegion(method.zone, region)) {
    throw new AppError("That delivery method does not serve your region.", {
      status: 422,
      code: "SHIPPING_UNAVAILABLE",
    });
  }

  const subtotal = items.reduce((sum, item) => sum.plus(item.lineTotal), roundMoney(0));
  let discount = roundMoney(0);
  let couponPublic: Quote["coupon"] = null;

  if (input.couponCode?.trim()) {
    const resolved = await resolveCoupon(input.couponCode, user, items, subtotal);
    discount = resolved.discount;
    couponPublic = resolved.public;
  }

  const settings = await getStoreSettings();
  const threshold = settings?.freeShippingThreshold ?? null;
  const domestic = !method.isPickup && decimal(method.price).lessThanOrEqualTo(150);
  const freeShippingApplied = Boolean(
    domestic && threshold && subtotal.minus(discount).greaterThanOrEqualTo(threshold),
  );
  const shipping = method.isPickup ? roundMoney(0) : freeShippingApplied ? roundMoney(0) : roundMoney(method.price);
  const freeShippingRemaining =
    domestic && threshold && !freeShippingApplied
      ? roundMoney(Decimal.max(decimal(threshold).minus(subtotal.minus(discount)), 0)).toString()
      : null;

  const taxConfig = await db.orm.public.TaxConfiguration.where({
    isActive: true,
    country: "Ghana",
  })
    .where((t) => or(t.region.eq(region), t.region.isNull()))
    .orderBy((t) => t.region.desc())
    .first();
  const taxRate = taxConfig?.rate ? decimal(taxConfig.rate) : new Decimal(0);
  const taxable = subtotal.minus(discount).plus(shipping);
  const tax = taxConfig ? calculateTax(taxable, taxRate, taxConfig.isInclusive) : roundMoney(0);
  const total = roundMoney(taxable.plus(tax));

  return {
    items,
    subtotal: roundMoney(subtotal).toString(),
    discount: roundMoney(discount).toString(),
    shipping: shipping.toString(),
    tax: tax.toString(),
    taxRate: taxRate.toString(),
    total: total.toString(),
    coupon: couponPublic,
    shippingMethod: {
      id: method.id,
      name: method.name,
      code: method.code,
      price: method.price.toString(),
      minDays: method.minDays,
      maxDays: method.maxDays,
      isPickup: method.isPickup,
    },
    freeShippingApplied,
    freeShippingRemaining,
  };
}

export async function getApplicableShippingOptions(region: string) {
  return getShippingOptions(region);
}
