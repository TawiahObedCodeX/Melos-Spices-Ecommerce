import { describe, expect, it } from "vitest";
import {
  decodeGuestCart,
  encodeGuestCart,
  normaliseGuestItems,
  signCartPayload,
} from "@/lib/cart-cookie-core";

const secret = "cart-test-secret-value-at-least-32-characters";

describe("guest cart cookie signing", () => {
  it("round-trips a signed cart", () => {
    const encoded = encodeGuestCart([{ variantId: "variant_1", quantity: 2 }], secret);
    expect(decodeGuestCart(encoded, secret)).toEqual([{ variantId: "variant_1", quantity: 2 }]);
  });

  it("rejects a tampered payload", () => {
    const encoded = encodeGuestCart([{ variantId: "variant_1", quantity: 1 }], secret);
    const [payload, signature] = encoded.split(".");
    const tampered = `${Buffer.from('{"variantId":"x"}').toString("base64url")}.${signature}`;
    expect(payload).toBeTruthy();
    expect(decodeGuestCart(tampered, secret)).toEqual([]);
  });

  it("rejects a token signed with a different secret", () => {
    const encoded = encodeGuestCart([{ variantId: "variant_1", quantity: 1 }], secret);
    expect(decodeGuestCart(encoded, "another-secret-value-at-least-32-chars")).toEqual([]);
  });

  it("returns an empty cart for missing, malformed and unsigned values", () => {
    expect(decodeGuestCart(undefined, secret)).toEqual([]);
    expect(decodeGuestCart(null, secret)).toEqual([]);
    expect(decodeGuestCart("", secret)).toEqual([]);
    expect(decodeGuestCart("not-a-cart", secret)).toEqual([]);
    expect(decodeGuestCart("abc.def", secret)).toEqual([]);
  });

  it("filters invalid entries and clamps quantities", () => {
    const payload = Buffer.from(
      JSON.stringify([
        { variantId: "a", quantity: 500 },
        { variantId: "b", quantity: -5 },
        { variantId: 5, quantity: 1 },
        { quantity: 1 },
        { variantId: "c", quantity: 1.5 },
        "nope",
      ]),
    ).toString("base64url");
    const token = `${payload}.${signCartPayload(payload, secret)}`;
    expect(decodeGuestCart(token, secret)).toEqual([
      { variantId: "a", quantity: 99 },
      { variantId: "b", quantity: 1 },
    ]);
  });
});

describe("normaliseGuestItems", () => {
  it("merges duplicate variants and caps quantities", () => {
    expect(
      normaliseGuestItems([
        { variantId: "a", quantity: 2 },
        { variantId: "a", quantity: 3 },
        { variantId: "b", quantity: 200 },
      ]),
    ).toEqual([
      { variantId: "a", quantity: 5 },
      { variantId: "b", quantity: 99 },
    ]);
  });

  it("caps the number of distinct lines", () => {
    const items = Array.from({ length: 75 }, (_, index) => ({ variantId: `v${index}`, quantity: 1 }));
    expect(normaliseGuestItems(items)).toHaveLength(50);
  });
});
