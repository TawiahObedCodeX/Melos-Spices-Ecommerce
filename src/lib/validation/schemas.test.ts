import { describe, expect, it } from "vitest";
import {
  addressSchema,
  cartItemSchema,
  checkoutSchema,
  passwordSchema,
  registerSchema,
  reviewSchema,
} from "@/lib/validation/schemas";

describe("passwordSchema", () => {
  it("accepts a password with a letter and a number of sufficient length", () => {
    expect(passwordSchema.safeParse("Spices2026").success).toBe(true);
  });

  it("rejects short, letter-only and number-only passwords", () => {
    expect(passwordSchema.safeParse("Ab1").success).toBe(false);
    expect(passwordSchema.safeParse("onlyletters").success).toBe(false);
    expect(passwordSchema.safeParse("123456789").success).toBe(false);
  });
});

describe("registerSchema", () => {
  it("normalises the email and defaults marketing opt-in to false", () => {
    const result = registerSchema.parse({
      name: "Ama Mensah",
      email: "  AMA@Example.COM ",
      password: "Spices2026",
    });
    expect(result.email).toBe("ama@example.com");
    expect(result.marketingOptIn).toBe(false);
  });
});

describe("addressSchema", () => {
  it("requires a valid Ghana region", () => {
    const base = {
      fullName: "Ama Mensah",
      phone: "0244000000",
      line1: "12 Market Road",
      city: "Accra",
    };
    expect(addressSchema.safeParse({ ...base, region: "Greater Accra" }).success).toBe(true);
    expect(addressSchema.safeParse({ ...base, region: "Lagos" }).success).toBe(false);
  });
});

describe("cartItemSchema", () => {
  it("coerces numeric quantities and enforces 1..99", () => {
    expect(cartItemSchema.parse({ variantId: "v1", quantity: "3" }).quantity).toBe(3);
    expect(cartItemSchema.safeParse({ variantId: "v1", quantity: "0" }).success).toBe(false);
    expect(cartItemSchema.safeParse({ variantId: "v1", quantity: "100" }).success).toBe(false);
  });
});

describe("checkoutSchema", () => {
  const base = {
    fullName: "Ama Mensah",
    email: "ama@example.com",
    phone: "0244000000",
    line1: "12 Market Road",
    city: "Accra",
    region: "Greater Accra",
    shippingMethodId: "method_1",
    paymentProvider: "PAYSTACK",
  };

  it("requires explicit terms acceptance", () => {
    expect(checkoutSchema.safeParse(base).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, acceptTerms: true }).success).toBe(true);
  });

  it("only accepts known payment providers", () => {
    expect(
      checkoutSchema.safeParse({ ...base, acceptTerms: true, paymentProvider: "CARD" }).success,
    ).toBe(false);
    expect(
      checkoutSchema.safeParse({ ...base, acceptTerms: true, paymentProvider: "CASH_ON_DELIVERY" }).success,
    ).toBe(true);
  });
});

describe("reviewSchema", () => {
  it("requires a rating between 1 and 5 and a substantive body", () => {
    expect(reviewSchema.safeParse({ productId: "p1", rating: 5, body: "Wonderful depth of flavour." }).success).toBe(
      true,
    );
    expect(reviewSchema.safeParse({ productId: "p1", rating: 6, body: "Wonderful depth of flavour." }).success).toBe(
      false,
    );
    expect(reviewSchema.safeParse({ productId: "p1", rating: 5, body: "Good" }).success).toBe(false);
  });
});
