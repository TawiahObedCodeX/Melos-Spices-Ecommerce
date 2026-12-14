import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

/**
 * Liveness/readiness probe. Optionally protected by HEALTH_CHECK_TOKEN.
 * Never exposes connection strings or credentials.
 */
export async function GET(request: Request) {
  if (env.HEALTH_CHECK_TOKEN) {
    const supplied = request.headers.get("x-health-token");
    if (supplied !== env.HEALTH_CHECK_TOKEN) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
  }

  const started = Date.now();
  try {
    await db.query(db.raw.sql`SELECT 1 AS ok`.returnsRow({ ok: "pg/int4@1" }).build());
    return NextResponse.json(
      {
        status: "ok",
        database: "up",
        latencyMs: Date.now() - started,
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        database: "down",
        latencyMs: Date.now() - started,
        timestamp: new Date().toISOString(),
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
