import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse } from "@/lib/errors";
import { createEmailVerificationToken } from "@/lib/auth/tokens";
import { sendEmail, verificationEmail } from "@/lib/email";
import { absoluteUrl } from "@/lib/utils";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { forgotPasswordSchema } from "@/lib/validation/schemas";
import { assertSameOrigin } from "@/lib/security/origin";
import { emailConfigured, isProduction } from "@/lib/env";

/** Resends a verification email. Always returns the same response to avoid account enumeration. */
export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "resend-verification", 5, 60 * 60 * 1000);
    const { email } = await readJson(request, forgotPasswordSchema);
    const user = await db.orm.public.User.where({ email }).first();

    let devUrl: string | undefined;
    if (user && !user.emailVerifiedAt && user.status === "PENDING_VERIFICATION") {
      const token = await createEmailVerificationToken(user.id);
      const url = absoluteUrl(`/verify-email?token=${encodeURIComponent(token)}`);
      const template = verificationEmail(user.name, url);
      const sent = await sendEmail({
        to: user.email,
        userId: user.id,
        subject: template.subject,
        html: template.html,
        text: template.text,
        template: "account.verify_email",
        dedupeKey: `verify:${user.id}:${new Date().toISOString().slice(0, 13)}`,
      });
      if (!isProduction && !emailConfigured && !sent) devUrl = url;
    }

    return NextResponse.json({
      ok: true,
      message: "If an unverified account exists for that address, a new verification email is on its way.",
      verificationUrl: devUrl,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
