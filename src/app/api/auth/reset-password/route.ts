import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { AppError, errorResponse } from "@/lib/errors";
import { findValidResetToken } from "@/lib/auth/tokens";
import { hashPassword } from "@/lib/auth/password";
import { revokeAllSessions } from "@/lib/auth/session";
import { resetPasswordSchema } from "@/lib/validation/schemas";
import { audit } from "@/lib/auth/audit";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "reset-password", 10, 60 * 60 * 1000);
    const input = await readJson(request, resetPasswordSchema);
    const record = await findValidResetToken(input.token);
    if (!record) {
      throw new AppError("That reset link is invalid or has expired.", {
        status: 422,
        code: "TOKEN_INVALID",
      });
    }

    const passwordHash = await hashPassword(input.password);
    await db.transaction(async (tx) => {
      await tx.orm.public.User.where({ id: record.userId }).update({ passwordHash });
      await tx.orm.public.PasswordResetToken.where({ id: record.id }).update({ usedAt: new Date() });
      await tx.orm.public.PasswordResetToken.where({ userId: record.userId, usedAt: null })
        .where((t) => t.id.neq(record.id))
        .deleteAndCount();
    });
    await revokeAllSessions(record.userId);
    await audit({
      actorId: record.userId,
      action: "account.password_reset",
      entityType: "User",
      entityId: record.userId,
    });

    return NextResponse.json({ ok: true, message: "Your password has been updated. Sign in with your new password." });
  } catch (error) {
    return errorResponse(error);
  }
}
