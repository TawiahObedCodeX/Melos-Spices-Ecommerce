import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { logger } from "@/lib/logger";

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string[]>;

  constructor(
    message: string,
    options: { status?: number; code?: string; details?: Record<string, string[]> } = {},
  ) {
    super(message);
    this.name = "AppError";
    this.status = options.status ?? 400;
    this.code = options.code ?? "BAD_REQUEST";
    this.details = options.details;
  }
}

export const unauthorized = (message = "You must be signed in to continue.") =>
  new AppError(message, { status: 401, code: "UNAUTHORIZED" });

export const forbidden = (message = "You do not have permission to do that.") =>
  new AppError(message, { status: 403, code: "FORBIDDEN" });

export const notFound = (message = "Not found.") =>
  new AppError(message, { status: 404, code: "NOT_FOUND" });

export const conflict = (message: string, code = "CONFLICT") =>
  new AppError(message, { status: 409, code });

export const validationError = (details: Record<string, string[]>, message = "Please check the highlighted fields.") =>
  new AppError(message, { status: 422, code: "VALIDATION_ERROR", details });

export function zodDetails(error: ZodError): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    result[key] = [...(result[key] ?? []), issue.message];
  }
  return result;
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      { error: error.message, code: error.code, details: error.details ?? null },
      { status: error.status },
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Please check the highlighted fields.",
        code: "VALIDATION_ERROR",
        details: zodDetails(error),
      },
      { status: 422 },
    );
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "That record already exists.", code: "DUPLICATE" },
        { status: 409 },
      );
    }
    if (error.code === "P2025") {
      return NextResponse.json({ error: "Not found.", code: "NOT_FOUND" }, { status: 404 });
    }
  }
  const correlationId = crypto.randomUUID();
  logger.error("Unhandled server error", {
    correlationId,
    error: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
  });
  return NextResponse.json(
    {
      error: "Something went wrong on our side. Please try again.",
      code: "INTERNAL_ERROR",
      correlationId,
    },
    { status: 500 },
  );
}

export async function safe<T>(fn: () => Promise<T>): Promise<T> {
  return fn();
}
