import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { AppError, errorResponse } from "@/lib/errors";
import { consumeEmailVerificationToken } from "@/lib/auth/tokens";
import { audit } from "@/lib/auth/audit";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";

const schema = z.object({ token: z.string().min(10).max(200) });

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "verify-email", 20, 15 * 60 * 1000);
    const { token } = await readJson(request, schema);
    const userId = await consumeEmailVerificationToken(token);
    if (!userId) {
      throw new AppError("That verification link is invalid or has expired. Request a new one.", {
        status: 422,
        code: "TOKEN_INVALID",
      });
    }
    await audit({ actorId: userId, action: "account.email_verified", entityType: "User", entityId: userId });
    const user = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
    return NextResponse.json({ ok: true, email: user?.email ?? null });
  } catch (error) {
    return errorResponse(error);
  }
}
