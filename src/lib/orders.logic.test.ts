import { describe, expect, it } from "vitest";
import {
  canTransitionOrder,
  customerCanCancelOrder,
  isPaymentAmountMismatch,
  paymentStatusAfterCancellation,
} from "./orders.logic";

describe("order transition rules", () => {
  it("allows normal fulfillment progression", () => {
    expect(canTransitionOrder("PENDING_PAYMENT", "PAID")).toBe(true);
    expect(canTransitionOrder("PAID", "CONFIRMED")).toBe(true);
    expect(canTransitionOrder("CONFIRMED", "PROCESSING")).toBe(true);
    expect(canTransitionOrder("PROCESSING", "PACKED")).toBe(true);
    expect(canTransitionOrder("PACKED", "SHIPPED")).toBe(true);
    expect(canTransitionOrder("SHIPPED", "OUT_FOR_DELIVERY")).toBe(true);
    expect(canTransitionOrder("OUT_FOR_DELIVERY", "DELIVERED")).toBe(true);
  });

  it("rejects invalid jumps", () => {
    expect(canTransitionOrder("PENDING_PAYMENT", "DELIVERED")).toBe(false);
    expect(canTransitionOrder("DELIVERED", "PAID")).toBe(false);
    expect(canTransitionOrder("CANCELLED", "PAID")).toBe(false);
    expect(canTransitionOrder("REFUNDED", "PROCESSING")).toBe(false);
  });

  it("allows admin cancellation only from configured pre-shipment states", () => {
    expect(canTransitionOrder("PAID", "CANCELLED")).toBe(true);
    expect(canTransitionOrder("SHIPPED", "CANCELLED")).toBe(false);
  });
});

describe("customer cancellation rules", () => {
  it("allows customer cancel before shipment", () => {
    expect(customerCanCancelOrder("PENDING_PAYMENT")).toBe(true);
    expect(customerCanCancelOrder("PAID")).toBe(true);
    expect(customerCanCancelOrder("CONFIRMED")).toBe(true);
    expect(customerCanCancelOrder("PROCESSING")).toBe(true);
  });

  it("blocks customer cancel after packing/shipment", () => {
    expect(customerCanCancelOrder("PACKED")).toBe(false);
    expect(customerCanCancelOrder("SHIPPED")).toBe(false);
    expect(customerCanCancelOrder("DELIVERED")).toBe(false);
  });
});

describe("payment cancellation/refund safety", () => {
  it("does not mark captured payments refunded on cancellation", () => {
    expect(paymentStatusAfterCancellation("SUCCEEDED")).toBe("SUCCEEDED");
    expect(paymentStatusAfterCancellation("FAILED")).toBe("FAILED");
    expect(paymentStatusAfterCancellation("REFUNDED")).toBe("REFUNDED");
  });

  it("abandons only pending/processing payment intents", () => {
    expect(paymentStatusAfterCancellation("PENDING")).toBe("ABANDONED");
    expect(paymentStatusAfterCancellation("PROCESSING")).toBe("ABANDONED");
  });
});

describe("payment amount mismatch", () => {
  it("treats exact and tiny rounding as match", () => {
    expect(isPaymentAmountMismatch(100, 100)).toBe(false);
    expect(isPaymentAmountMismatch(100, 100.005)).toBe(false);
  });

  it("flags real mismatches", () => {
    expect(isPaymentAmountMismatch(100, 99.5)).toBe(true);
    expect(isPaymentAmountMismatch(100, 100.02)).toBe(true);
  });
});
