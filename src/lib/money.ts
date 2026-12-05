import { Prisma } from "@prisma/client";

export type Money = Prisma.Decimal;
export type MoneyLike = Prisma.Decimal | string | number;

export function decimal(value: MoneyLike): Prisma.Decimal {
  return new Prisma.Decimal(value);
}

export function addMoney(...values: MoneyLike[]): Prisma.Decimal {
  return values.reduce<Prisma.Decimal>((total, value) => total.plus(decimal(value)), new Prisma.Decimal(0));
}

export function roundMoney(value: MoneyLike): Prisma.Decimal {
  return decimal(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function toPesewas(value: MoneyLike): number {
  return Number(roundMoney(value).times(100).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).toString());
}

export function fromPesewas(pesewas: number): Prisma.Decimal {
  return roundMoney(new Prisma.Decimal(pesewas).dividedBy(100));
}

export function minMoney(...values: MoneyLike[]): Prisma.Decimal {
  return values.map(decimal).reduce((min, value) => (value.lessThan(min) ? value : min));
}

export function clampMoney(value: MoneyLike, min: MoneyLike, max: MoneyLike): Prisma.Decimal {
  const v = decimal(value);
  if (v.lessThan(decimal(min))) return roundMoney(min);
  if (v.greaterThan(decimal(max))) return roundMoney(max);
  return roundMoney(v);
}

export interface CouponRule {
  type: "PERCENTAGE" | "FIXED";
  value: MoneyLike;
  scope: "ORDER" | "PRODUCT" | "CATEGORY";
  minOrderAmount?: MoneyLike | null;
  maxDiscountAmount?: MoneyLike | null;
}

/** Pure discount calculation. Never returns a negative amount or one above the eligible subtotal. */
export function calculateDiscount(rule: CouponRule, orderSubtotal: MoneyLike, eligibleSubtotal: MoneyLike): Prisma.Decimal {
  const subtotal = decimal(orderSubtotal);
  const eligible = decimal(eligibleSubtotal);
  if (subtotal.lessThanOrEqualTo(0) || eligible.lessThanOrEqualTo(0)) return new Prisma.Decimal(0);
  if (rule.minOrderAmount && subtotal.lessThan(decimal(rule.minOrderAmount))) return new Prisma.Decimal(0);

  let discount: Prisma.Decimal;
  if (rule.type === "PERCENTAGE") {
    const percentage = decimal(rule.value);
    const bounded = Prisma.Decimal.min(Prisma.Decimal.max(percentage, 0), 100);
    discount = eligible.times(bounded).dividedBy(100);
  } else {
    discount = Prisma.Decimal.min(decimal(rule.value), eligible);
  }

  if (rule.maxDiscountAmount) {
    discount = Prisma.Decimal.min(discount, decimal(rule.maxDiscountAmount));
  }
  if (discount.lessThan(0)) return new Prisma.Decimal(0);
  return roundMoney(Prisma.Decimal.min(discount, eligible));
}

export function calculateTax(
  taxableAmount: MoneyLike,
  ratePercent: MoneyLike,
  inclusive = false,
): Prisma.Decimal {
  const amount = decimal(taxableAmount);
  const rate = decimal(ratePercent).dividedBy(100);
  if (amount.lessThanOrEqualTo(0) || rate.lessThanOrEqualTo(0)) return new Prisma.Decimal(0);
  if (inclusive) {
    // Tax already contained in the price: amount - amount / (1 + rate)
    return roundMoney(amount.minus(amount.dividedBy(rate.plus(1))));
  }
  return roundMoney(amount.times(rate));
}
