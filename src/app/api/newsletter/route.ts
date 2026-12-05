import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse } from "@/lib/errors";
import { newsletterSchema } from "@/lib/validation/schemas";
import { getCurrentUser } from "@/lib/auth/session";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "newsletter", 10, 60 * 60 * 1000);
    const { email } = await readJson(request, newsletterSchema);
    const user = await getCurrentUser();

    await db.newsletterSubscriber.upsert({
      where: { email },
      update: { isActive: true, unsubscribedAt: null, ...(user?.email === email ? { userId: user.id } : {}) },
      create: { email, ...(user?.email === email ? { userId: user.id } : {}) },
    });

    return NextResponse.json({ ok: true, message: "You're on the list. Welcome to the pantry." });
  } catch (error) {
    return errorResponse(error);
  }
}
