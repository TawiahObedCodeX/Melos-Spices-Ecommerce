import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse, conflict } from "@/lib/errors";
import { registerSchema } from "@/lib/validation/schemas";
import { hashPassword } from "@/lib/auth/password";
import { createEmailVerificationToken } from "@/lib/auth/tokens";
import { sendEmail, verificationEmail } from "@/lib/email";
import { absoluteUrl } from "@/lib/utils";
import { audit } from "@/lib/auth/audit";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";
import { emailConfigured, isProduction } from "@/lib/env";

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "register", 6, 60 * 60 * 1000);

    const input = await readJson(request, registerSchema);
    const existing = await db.orm.public.User.where({ email: input.email }).first();
    if (existing) {
      throw conflict("An account with that email already exists.", "EMAIL_IN_USE");
    }

    const role = await db.orm.public.Role.where({ name: "CUSTOMER" }).first();
    if (!role) throw new Error("Customer role is not seeded.");

    const passwordHash = await hashPassword(input.password);
    const user = await db.orm.public.User.create({
      email: input.email,
      name: input.name,
      phone: input.phone || null,
      passwordHash,
      roleId: role.id,
      status: "PENDING_VERIFICATION",
      profile: (r) => r.create({ marketingOptIn: input.marketingOptIn ?? false }),
      wishlist: (r) => r.create({}),
    });

    if (input.marketingOptIn) {
      await db.orm.public.NewsletterSubscriber.upsert({
        update: { isActive: true, unsubscribedAt: null, userId: user.id },
        create: { email: input.email, userId: user.id },
        conflictOn: { email: input.email } as never,
      });
    }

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
    });

    await audit({
      actorId: user.id,
      action: "account.registered",
      entityType: "User",
      entityId: user.id,
      metadata: { email: user.email },
    });

    return NextResponse.json({
      ok: true,
      emailSent: sent,
      // Development convenience only when SMTP is unavailable. Never returned in production.
      verificationUrl: !isProduction && !emailConfigured ? url : undefined,
      message: sent
        ? "Check your inbox to verify your email address."
        : "Account created. Email delivery is not configured on this environment; use the verification link provided.",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
