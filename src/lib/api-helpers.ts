import "server-only";
import { NextRequest, NextResponse } from "next/server";
import type { ZodTypeAny, z } from "zod";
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

export async function readJson<S extends ZodTypeAny>(request: Request, schema: S): Promise<z.infer<S>> {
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

export function requestOriginAllowed(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  const expected = `${proto}://${host}`;
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  return origin === expected || origin === configured;
}
