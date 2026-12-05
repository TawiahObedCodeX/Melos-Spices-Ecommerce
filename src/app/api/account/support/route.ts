import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { errorResponse, notFound } from "@/lib/errors";
import { requireApiUser } from "@/lib/auth/session";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";

const schema = z.object({
  conversationId: z.string().optional(),
  subject: z.string().trim().min(3).max(160).optional(),
  message: z.string().trim().min(2).max(5000),
  orderId: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "support", 20, 60 * 60 * 1000);
    const user = await requireApiUser();
    const input = await readJson(request, schema);

    if (input.conversationId) {
      const conversation = await db.supportConversation.findUnique({
        where: { id: input.conversationId },
      });
      if (!conversation || conversation.userId !== user.id) throw notFound("Conversation not found.");
      if (conversation.status === "CLOSED") {
        return NextResponse.json(
          { error: "This conversation is closed. Start a new one if you still need help." },
          { status: 409 },
        );
      }
      await db.$transaction([
        db.supportMessage.create({
          data: {
            conversationId: conversation.id,
            senderId: user.id,
            author: "CUSTOMER",
            body: input.message,
          },
        }),
        db.supportConversation.update({
          where: { id: conversation.id },
          data: { lastMessageAt: new Date(), status: "OPEN" },
        }),
      ]);
      return NextResponse.json({ ok: true, conversationId: conversation.id, message: "Message sent to our support team." });
    }

    if (!input.subject) {
      return NextResponse.json({ error: "Add a subject for your message." }, { status: 422 });
    }

    let orderId: string | null = null;
    if (input.orderId) {
      const order = await db.order.findUnique({ where: { id: input.orderId }, select: { id: true, userId: true } });
      if (order && order.userId === user.id) orderId = order.id;
    }

    const conversation = await db.supportConversation.create({
      data: {
        userId: user.id,
        customerEmail: user.email,
        subject: input.subject,
        orderId,
        lastMessageAt: new Date(),
        messages: {
          create: { senderId: user.id, author: "CUSTOMER", body: input.message },
        },
      },
    });

    return NextResponse.json({
      ok: true,
      conversationId: conversation.id,
      message: "Message sent. Our team replies within one business day.",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
