import "server-only";
import { headers } from "next/headers";
import { forbidden } from "@/lib/errors";

/**
 * Defence-in-depth CSRF check for cookie-authenticated JSON endpoints.
 * SameSite=Lax already blocks cross-site cookie POSTs in modern browsers; this
 * additionally validates the Origin header when one is supplied.
 */
export async function assertSameOrigin(): Promise<void> {
  const headerStore = await headers();
  const origin = headerStore.get("origin");
  if (!origin) return; // non-browser client; no ambient browser credentials

  const host = headerStore.get("host");
  const proto = headerStore.get("x-forwarded-proto") ?? "http";
  const expected = `${proto}://${host}`;
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");

  if (origin !== expected && origin !== configured) {
    throw forbidden("Request origin is not allowed.");
  }
}
