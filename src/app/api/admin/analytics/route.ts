import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { enforceRateLimit, noStore } from "@/lib/api-helpers";
import { AppError, errorResponse } from "@/lib/errors";
import { AnalyticsRangeError } from "@/lib/analytics/date-range";
import { analyticsQuerySchema, toAnalyticsFilters } from "@/lib/analytics/params";
import { getAnalytics } from "@/lib/analytics/queries";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/analytics
 *
 * Admin-only, read-only sales analytics. Aggregation happens in Postgres so
 * the browser only ever receives the small, aggregated result sets that the
 * charts render — never the order book itself.
 */
export async function GET(request: NextRequest) {
  try {
    await requirePermission(PERMISSIONS.ANALYTICS_VIEW);
    enforceRateLimit(request, "admin-analytics", 120, 60_000);

    const raw = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = analyticsQuerySchema.parse(raw);
    const data = await getAnalytics(toAnalyticsFilters(query));

    return noStore(NextResponse.json(data));
  } catch (error) {
    if (error instanceof AnalyticsRangeError) {
      return errorResponse(
        new AppError(error.message, { status: 422, code: "INVALID_RANGE" }),
      );
    }
    return errorResponse(error);
  }
}
