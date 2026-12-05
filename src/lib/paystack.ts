import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";

interface PaystackEnvelope<T> {
  status: boolean;
  message: string;
  data: T;
}

interface InitializeData {
  authorization_url: string;
  access_code: string;
  reference: string;
}

interface VerifyData {
  id: number;
  status: string;
  reference: string;
  amount: number;
  currency: string;
  channel: string | null;
  gateway_response: string;
  paid_at: string | null;
}

function secretKey(): string {
  if (!env.PAYSTACK_SECRET_KEY) {
    throw new AppError("Online payment is not configured.", { status: 503, code: "PAYMENT_UNAVAILABLE" });
  }
  return env.PAYSTACK_SECRET_KEY;
}

async function paystackRequest<T>(path: string, init?: RequestInit): Promise<PaystackEnvelope<T>> {
  const response = await fetch(`${env.PAYSTACK_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const payload = (await response.json().catch(() => null)) as PaystackEnvelope<T> | null;
  if (!response.ok || !payload || payload.status === false) {
    logger.error("Paystack request failed", {
      path,
      status: response.status,
      message: payload?.message ?? "No response body",
    });
    throw new AppError(payload?.message || "The payment provider rejected the request.", {
      status: 502,
      code: "PAYMENT_PROVIDER_ERROR",
    });
  }
  return payload;
}

export async function initializeTransaction(input: {
  email: string;
  amountPesewas: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}) {
  const payload = await paystackRequest<InitializeData>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount: input.amountPesewas,
      currency: "GHS",
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata ?? {},
      channels: ["card", "mobile_money", "bank_transfer"],
    }),
  });
  return payload.data;
}

export async function verifyTransaction(reference: string) {
  const payload = await paystackRequest<VerifyData>(
    `/transaction/verify/${encodeURIComponent(reference)}`,
  );
  return payload.data;
}

/**
 * Paystack signs webhook bodies with HMAC SHA512 using the secret key.
 * PAYSTACK_WEBHOOK_SECRET is supported for deployments that rotate it separately.
 */
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const secret = env.PAYSTACK_WEBHOOK_SECRET || env.PAYSTACK_SECRET_KEY;
  if (!secret) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
  const received = Buffer.from(signature, "utf8");
  const computed = Buffer.from(expected, "utf8");
  if (received.length !== computed.length) return false;
  return timingSafeEqual(received, computed);
}

export function mapPaystackStatus(status: string): "success" | "failed" | "pending" {
  if (status === "success") return "success";
  if (status === "abandoned" || status === "failed" || status === "reversed") return "failed";
  return "pending";
}
