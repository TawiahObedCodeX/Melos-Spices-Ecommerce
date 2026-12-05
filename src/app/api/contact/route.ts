import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse } from "@/lib/errors";
import { contactSchema } from "@/lib/validation/schemas";
import { getCurrentUser } from "@/lib/auth/session";
import { sendEmail, emailLayout, escapeHtml } from "@/lib/email";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "contact", 5, 60 * 60 * 1000);
    const input = await readJson(request, contactSchema);
    const user = await getCurrentUser();

    await db.contactMessage.create({
      data: {
        userId: user?.id ?? null,
        name: input.name,
        email: input.email,
        subject: input.subject,
        message: input.message,
      },
    });

    const settings = await db.storeSettings.findUnique({ where: { id: "default" } });
    if (settings?.supportEmail) {
      await sendEmail({
        to: settings.supportEmail,
        subject: `Contact form: ${input.subject}`,
        template: "contact.form",
        text: `From ${input.name} <${input.email}>\n\n${input.message}`,
        html: emailLayout(
          "New contact message",
          `<p><strong>${escapeHtml(input.name)}</strong> &lt;${escapeHtml(input.email)}&gt;</p>
           <p><strong>${escapeHtml(input.subject)}</strong></p>
           <p style="white-space:pre-wrap;">${escapeHtml(input.message)}</p>`,
        ),
      }).catch(() => undefined);
    }

    return NextResponse.json({ ok: true, message: "Thank you — our team will reply within one business day." });
  } catch (error) {
    return errorResponse(error);
  }
}
