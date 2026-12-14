import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { errorResponse, notFound } from "@/lib/errors";
import { requireApiUser } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { profileSchema, passwordSchema } from "@/lib/validation/schemas";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";
import { audit } from "@/lib/auth/audit";

const extended = profileSchema.extend({ marketingOptIn: z.boolean().optional() });

export async function PATCH(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "profile", 30, 15 * 60 * 1000);
    const user = await requireApiUser();
    const input = await readJson(request, extended);

    await db.transaction(async (tx) => {
      await tx.orm.public.User.where({ id: user.id }).update({
        name: input.name,
        phone: input.phone || null,
      });
      await tx.orm.public.CustomerProfile.upsert({
        update: { marketingOptIn: input.marketingOptIn ?? false },
        create: { userId: user.id, marketingOptIn: input.marketingOptIn ?? false },
        conflictOn: { userId: user.id } as never,
      });
    });

    if (input.marketingOptIn) {
      await db.orm.public.NewsletterSubscriber.upsert({
        update: { isActive: true, unsubscribedAt: null, userId: user.id },
        create: { email: user.email, userId: user.id },
        conflictOn: { email: user.email } as never,
      });
    } else {
      await db.orm.public.NewsletterSubscriber.where({ email: user.email }).updateAndCount({
        isActive: false,
        unsubscribedAt: new Date(),
      });
    }

    await audit({ actorId: user.id, action: "account.profile_updated", entityType: "User", entityId: user.id });
    return NextResponse.json({ ok: true, message: "Profile updated." });
  } catch (error) {
    return errorResponse(error);
  }
}

const passwordChange = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});

export async function PUT(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "password-change", 5, 60 * 60 * 1000);
    const user = await requireApiUser();
    const input = await readJson(request, passwordChange);
    const record = await db.orm.public.User.where({ id: user.id }).first();
    if (!record) throw notFound("User not found.");
    if (!(await verifyPassword(input.currentPassword, record.passwordHash))) {
      return NextResponse.json(
        { error: "Your current password is incorrect.", code: "INVALID_PASSWORD" },
        { status: 422 },
      );
    }
    await db.orm.public.User.where({ id: user.id }).update({
      passwordHash: await hashPassword(input.newPassword),
    });
    await audit({ actorId: user.id, action: "account.password_changed", entityType: "User", entityId: user.id });
    return NextResponse.json({ ok: true, message: "Password updated." });
  } catch (error) {
    return errorResponse(error);
  }
}
