import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/errors";
import { destroyCurrentSession, getCurrentUser } from "@/lib/auth/session";
import { audit } from "@/lib/auth/audit";
import { assertSameOrigin } from "@/lib/security/origin";

export async function POST() {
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
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
