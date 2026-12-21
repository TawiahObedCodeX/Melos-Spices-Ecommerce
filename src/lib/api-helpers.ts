import "server-only";
import { NextRequest, NextResponse } from "next/server";
import type { ZodTypeAny, z } from "zod";
import { appUrl } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/security/rate-limit";

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip") ?? "local";
}

export function enforceRateLimit(request: Request, scope: string, limit: number, windowMs: number) {
  const result = rateLimit(`${scope}:${clientIp(request)}`, limit, windowMs);
  if (!result.allowed) {
    throw new AppError("Too many requests. Please wait a moment and try again.", {
      status: 429,
      code: "RATE_LIMITED",
    });
  }
}

export async function readJson<S extends ZodTypeAny>(
  request: Request,
  schema: S,
): Promise<z.infer<S>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new AppError("Send a valid JSON body.", { status: 400, code: "INVALID_JSON" });
  }
  return schema.parse(body);
}

export function noStore<T>(response: NextResponse<T>): NextResponse<T> {
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}

function normalizeOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function requestOriginAllowed(request: NextRequest): boolean {
  const origin = normalizeOrigin(request.headers.get("origin"));
  if (!origin) return true;

  const configured = normalizeOrigin(appUrl);
  if (configured && origin === configured) return true;

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return false;

  const protoHeader =
    request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  const protos = protoHeader
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  for (const proto of protos) {
    const expected = normalizeOrigin(`${proto}://${host}`);
    if (expected && origin === expected) return true;
  }

  try {
    const originUrl = new URL(origin);
    const hostUrl = new URL(`http://${host}`);
    const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
    if (
      localHosts.has(originUrl.hostname) &&
      localHosts.has(hostUrl.hostname) &&
      originUrl.port === hostUrl.port
    ) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}
