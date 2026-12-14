import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse } from "@/lib/errors";
import { createPasswordResetToken } from "@/lib/auth/tokens";
import { sendEmail, passwordResetEmail } from "@/lib/email";
import { absoluteUrl } from "@/lib/utils";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { forgotPasswordSchema } from "@/lib/validation/schemas";
import { assertSameOrigin } from "@/lib/security/origin";
import { emailConfigured, isProduction } from "@/lib/env";

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "forgot-password", 5, 60 * 60 * 1000);
    const { email } = await readJson(request, forgotPasswordSchema);
    const user = await db.orm.public.User.where({ email }).first();

    let devUrl: string | undefined;
    if (user && !user.deletedAt) {
      const token = await createPasswordResetToken(user.id);
      const url = absoluteUrl(`/reset-password?token=${encodeURIComponent(token)}`);
      const template = passwordResetEmail(user.name, url);
      const sent = await sendEmail({
        to: user.email,
        userId: user.id,
        subject: template.subject,
        html: template.html,
        text: template.text,
        template: "account.password_reset",
      });
      if (!isProduction && !emailConfigured && !sent) devUrl = url;
    }

    return NextResponse.json({
      ok: true,
      message: "If an account exists for that email, a password reset link is on its way.",
      resetUrl: devUrl,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
