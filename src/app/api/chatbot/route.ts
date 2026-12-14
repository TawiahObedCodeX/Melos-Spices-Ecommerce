import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { AppError, errorResponse } from "@/lib/errors";
import { getCurrentUser } from "@/lib/auth/session";
import { chatbotSchema } from "@/lib/validation/schemas";
import { runChatbot } from "@/lib/chatbot";
import { enforceRateLimit, readJson, clientIp } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";
import { rateLimit } from "@/lib/security/rate-limit";
import { env } from "@/lib/env";

const VISITOR_COOKIE = "melos_visitor";

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "chatbot-ip", env.AI_MAX_REQUESTS_PER_HOUR * 4, 60 * 60 * 1000);

    const user = await getCurrentUser();
    const settings = await db.orm.public.StoreSettings.where({ id: "default" }).first();
    if (settings && settings.aiEnabled === false) {
      throw new AppError("The assistant is temporarily unavailable.", { status: 503, code: "AI_DISABLED" });
    }

    const identity = user ? `user:${user.id}` : `ip:${clientIp(request)}`;
    const limited = rateLimit(`chatbot:${identity}`, env.AI_MAX_REQUESTS_PER_HOUR, 60 * 60 * 1000);
    if (!limited.allowed) {
      throw new AppError(
        `You have reached the assistant limit for this hour. Please try again in ${Math.ceil(limited.retryAfterSeconds / 60)} minutes, or email hello@melosspices.com.`,
        { status: 429, code: "AI_RATE_LIMITED" },
      );
    }

    const input = await readJson(request, chatbotSchema);
    const cookieStore = await cookies();
    let visitorId = cookieStore.get(VISITOR_COOKIE)?.value ?? null;
    if (!visitorId) {
      visitorId = randomUUID();
      cookieStore.set(VISITOR_COOKIE, visitorId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    const result = await runChatbot({
      message: input.message,
      conversationId: input.conversationId || null,
      ctx: { user, visitorId },
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return errorResponse(error);
  }
}
