import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { AppError, errorResponse, unauthorized } from "@/lib/errors";
import { loginSchema } from "@/lib/validation/schemas";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, getRequestMeta } from "@/lib/auth/session";
import { mergeGuestCart } from "@/lib/cart";
import { audit } from "@/lib/auth/audit";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "login", 10, 15 * 60 * 1000);

    const input = await readJson(request, loginSchema);
    const user = await db.user.findUnique({ where: { email: input.email } });

    // Constant-ish response: always say the same thing for unknown email and bad password.
    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      throw unauthorized("Email or password is incorrect.");
    }
    if (user.deletedAt || user.status === "DELETED") {
      throw unauthorized("Email or password is incorrect.");
    }
    if (user.status === "SUSPENDED") {
      throw new AppError("This account is suspended. Please contact support.", {
        status: 403,
        code: "ACCOUNT_SUSPENDED",
      });
    }
    if (user.status === "PENDING_VERIFICATION") {
      throw new AppError("Verify your email address before signing in.", {
        status: 403,
        code: "EMAIL_UNVERIFIED",
      });
    }

    const meta = await getRequestMeta();
    await createSession(user.id, meta);
    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await mergeGuestCart(user.id);

    await audit({
      actorId: user.id,
      action: "account.login",
      entityType: "User",
      entityId: user.id,
    });

    const role = await db.role.findUnique({ where: { id: user.roleId }, select: { name: true } });
    return NextResponse.json({
      ok: true,
      redirect: role?.name === "CUSTOMER" ? "/account" : "/admin",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
