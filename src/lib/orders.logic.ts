export const CUSTOMER_CANCELLABLE_STATUSES = new Set([
  "PENDING_PAYMENT",
  "PAID",
  "CONFIRMED",
  "PROCESSING",
]);

export const ORDER_TRANSITIONS: Record<string, string[]> = {
  PENDING_PAYMENT: ["PAYMENT_PROCESSING", "PAID", "CANCELLED", "FAILED"],
  PAYMENT_PROCESSING: ["PAID", "FAILED", "CANCELLED"],
  PAID: ["CONFIRMED", "CANCELLED", "REFUND_REQUESTED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["PACKED", "CANCELLED"],
  PACKED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY", "DELIVERED"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: ["REFUND_REQUESTED"],
  REFUND_REQUESTED: ["REFUNDED", "DELIVERED"],
  CANCELLED: [],
  REFUNDED: [],
  FAILED: ["CANCELLED"],
};

export function canTransitionOrder(from: string, to: string): boolean {
  return (ORDER_TRANSITIONS[from] ?? []).includes(to);
}

export function customerCanCancelOrder(status: string): boolean {
  return CUSTOMER_CANCELLABLE_STATUSES.has(status);
}

/**
 * Cancellation must not fabricate a refund for a captured payment.
 * Captured money remains "SUCCEEDED" until an explicit refund record/process
 * marks it refunded. Only pending/processing payment intents are abandoned.
 */
export type PaymentStatusValue =
  | "PENDING"
  | "PROCESSING"
  | "SUCCEEDED"
  | "FAILED"
  | "ABANDONED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";

export function paymentStatusAfterCancellation<T extends string>(current: T): T | "ABANDONED" {
  return current === "PENDING" || current === "PROCESSING" ? "ABANDONED" : current;
}

export function isPaymentAmountMismatch(expected: number, paid: number): boolean {
  return Math.abs(paid - expected) > 0.009;
}
