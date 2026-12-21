import "server-only";
import { headers } from "next/headers";
import { appUrl } from "@/lib/env";
import { forbidden } from "@/lib/errors";

function normalizeOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/**
 * Defence-in-depth CSRF check for cookie-authenticated mutating endpoints.
 * SameSite=Lax already blocks cross-site cookie POSTs in modern browsers; this
 * additionally validates the Origin header when one is supplied.
 *
 * We allow:
 * - no Origin header (non-browser / same-origin server calls)
 * - Origin matching the configured public app URL (APP_URL / NEXT_PUBLIC_APP_URL)
 * - Origin matching the current request host/proto as seen by the server
 *
 * This stays strict (no wildcard) while avoiding false rejects behind local/dev
 * proxies where x-forwarded-proto can be ambiguous.
 */
export async function assertSameOrigin(): Promise<void> {
  const headerStore = await headers();
  const origin = normalizeOrigin(headerStore.get("origin"));
  if (!origin) return; // non-browser client; no ambient browser credentials

  const configured = normalizeOrigin(appUrl);
  if (configured && origin === configured) return;

  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  if (!host) throw forbidden("Request origin is not allowed.");

  const protoHeader = headerStore.get("x-forwarded-proto") ?? "http";
  const protos = protoHeader
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  for (const proto of protos) {
    const expected = normalizeOrigin(`${proto}://${host}`);
    if (expected && origin === expected) return;
  }

  // Fallback for local development where Host may be localhost but Origin uses 127.0.0.1 (or vice versa).
  try {
    const originUrl = new URL(origin);
    const hostUrl = new URL(`http://${host}`);
    const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
    if (
      localHosts.has(originUrl.hostname) &&
      localHosts.has(hostUrl.hostname) &&
      originUrl.port === hostUrl.port
    ) {
      return;
    }
  } catch {
    // ignore parse failures and reject below
  }

  throw forbidden("Request origin is not allowed.");
}
