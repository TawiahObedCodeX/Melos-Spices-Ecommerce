import { describe, expect, it } from "vitest";
import {
  addMoney,
  calculateDiscount,
  calculateTax,
  clampMoney,
  decimal,
  fromPesewas,
  minMoney,
  roundMoney,
  toPesewas,
} from "@/lib/money";

describe("money helpers", () => {
  it("rounds half up to two decimal places", () => {
    expect(roundMoney("10.005").toString()).toBe("10.01");
    expect(roundMoney("10.004").toString()).toBe("10");
    expect(roundMoney("0").toString()).toBe("0");
  });

  it("adds decimal values without floating point drift", () => {
    expect(addMoney("0.1", "0.2").toString()).toBe("0.3");
    expect(addMoney("19.99", "0.01", "5.00").toString()).toBe("25");
  });

  it("converts to and from integer pesewas at the payment boundary", () => {
    expect(toPesewas("19.99")).toBe(1999);
    expect(toPesewas("0.01")).toBe(1);
    expect(toPesewas(0)).toBe(0);
    expect(fromPesewas(1999).toString()).toBe("19.99");
    expect(fromPesewas(0).toString()).toBe("0");
  });

  it("compares and clamps decimal values", () => {
    expect(minMoney("5.00", "3.50", "9.00").toString()).toBe("3.5");
    expect(clampMoney("1.00", "2.00", "8.00").toString()).toBe("2");
    expect(clampMoney("10.00", "2.00", "8.00").toString()).toBe("8");
    expect(clampMoney("5.00", "2.00", "8.00").toString()).toBe("5");
  });

  it("treats decimals as exact values, not JS numbers", () => {
    expect(decimal("0.1").plus(decimal("0.2")).toString()).toBe("0.3");
  });
});

describe("calculateDiscount", () => {
  const orderRule = {
    type: "PERCENTAGE" as const,
    scope: "ORDER" as const,
    value: "10",
  };

  it("applies a percentage discount to the eligible subtotal", () => {
    expect(calculateDiscount(orderRule, "200.00", "200.00").toString()).toBe("20");
  });

  it("caps a percentage at 100%", () => {
    expect(calculateDiscount({ ...orderRule, value: "150" }, "100.00", "100.00").toString()).toBe("100");
  });

  it("never discounts more than the eligible subtotal for fixed coupons", () => {
    expect(calculateDiscount({ ...orderRule, type: "FIXED", value: "500" }, "100.00", "100.00").toString()).toBe(
      "100",
    );
  });

  it("returns zero when the minimum order is not met", () => {
    expect(
      calculateDiscount({ ...orderRule, minOrderAmount: "100.00" }, "99.99", "99.99").toString(),
    ).toBe("0");
  });

  it("honours the maximum discount cap", () => {
    expect(
      calculateDiscount({ ...orderRule, value: "50", maxDiscountAmount: "15.00" }, "100.00", "100.00").toString(),
    ).toBe("15");
  });

  it("returns zero for empty or non-positive baskets", () => {
    expect(calculateDiscount(orderRule, "0", "0").toString()).toBe("0");
    expect(calculateDiscount(orderRule, "100", "0").toString()).toBe("0");
  });

  it("never returns a negative discount", () => {
    expect(calculateDiscount({ ...orderRule, type: "FIXED", value: "-20" }, "100", "100").toString()).toBe("0");
  });
});

describe("calculateTax", () => {
  it("returns zero when the rate is zero", () => {
    expect(calculateTax("100.00", "0").toString()).toBe("0");
  });

  it("calculates exclusive tax on the taxable amount", () => {
    expect(calculateTax("100.00", "15").toString()).toBe("15");
  });

  it("extracts inclusive tax from a gross amount", () => {
    // 115 gross at 15% inclusive contains 15.00 tax.
    expect(calculateTax("115.00", "15", true).toString()).toBe("15");
  });

  it("never returns tax for zero or negative amounts", () => {
    expect(calculateTax("0", "15").toString()).toBe("0");
    expect(calculateTax("-10", "15").toString()).toBe("0");
  });
});
