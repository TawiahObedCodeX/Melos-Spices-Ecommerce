import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/errors";
import { destroyCurrentSession, getCurrentUser } from "@/lib/auth/session";
import { audit } from "@/lib/auth/audit";
import { assertSameOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const user = await getCurrentUser();
    await destroyCurrentSession();
    if (user) {
      await audit({
        actorId: user.id,
        action: "account.logout",
        entityType: "User",
        entityId: user.id,
      });
    }

    const accept = request.headers.get("accept") ?? "";
    const fetchMode = request.headers.get("sec-fetch-mode");
    const isBrowserNavigation = fetchMode === "navigate" || accept.includes("text/html");
    if (isBrowserNavigation) {
      return NextResponse.redirect(new URL("/", request.url), 303);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
