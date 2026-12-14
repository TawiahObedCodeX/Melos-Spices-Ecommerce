import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { db } from "@/lib/db";
import { env, emailConfigured } from "@/lib/env";
import { logger } from "@/lib/logger";

let transporter: Transporter | null = null;

async function markNotificationAttempt(
  id: string,
  patch: { status: "FAILED" | "SENT"; sentAt?: Date; error?: string | null },
): Promise<void> {
  await db.orm.public.Notification.where({ id }).updateAll((n, { fns }) => ({
    ...patch,
    attempts: fns.raw`${n.attempts} + ${1}`.returns("pg/int4@1"),
  }));
}

function getTransport(): Transporter | null {
  if (!emailConfigured) return null;
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
  });
  return transporter;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function emailLayout(title: string, bodyHtml: string, footerNote = ""): string {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#E8EEE7;font-family:Inter,Arial,sans-serif;color:#2F3A33;">
    <div style="max-width:600px;margin:0 auto;padding:32px 20px;">
      <div style="text-align:center;padding-bottom:20px;">
        <div style="font-family:Georgia,serif;font-size:26px;color:#244B3C;letter-spacing:-0.5px;">Melo's Spices</div>
        <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#8A5F1F;margin-top:4px;">Premium botanical spice market</div>
      </div>
      <div style="background:#FCFBFC;border:1px solid #D9DED8;border-radius:16px;padding:28px;">
        <h1 style="font-family:Georgia,serif;font-size:24px;color:#244B3C;margin:0 0 16px;">${escapeHtml(title)}</h1>
        ${bodyHtml}
      </div>
      <p style="font-size:12px;color:#5F675F;text-align:center;margin-top:20px;line-height:1.6;">
        ${footerNote || "Melo's Spices · Accra, Ghana · hello@melosspices.com"}
      </p>
    </div>
  </body>
</html>`;
}

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  template: string;
  userId?: string | null;
  dedupeKey?: string;
}

/**
 * Sends email and records the attempt in the notification outbox.
 * Returns false when SMTP is not configured or delivery fails; callers must not
 * treat that as a successful send.
 */
export async function sendEmail(input: SendEmailInput): Promise<boolean> {
  if (input.dedupeKey) {
    const existing = await db.orm.public.Notification.where({ dedupeKey: input.dedupeKey }).first();
    if (existing) return existing.status === "SENT";
  }

  const notification = await db.orm.public.Notification
    .create({
      userId: input.userId ?? null,
      email: input.to,
      channel: "EMAIL",
      template: input.template,
      title: input.subject,
      body: input.text.slice(0, 4000),
      status: "PENDING",
      dedupeKey: input.dedupeKey,
    })
    .catch(async (error: unknown) => {
      if (input.dedupeKey) {
        const existing = await db.orm.public.Notification.where({ dedupeKey: input.dedupeKey }).first();
        if (existing) return existing;
      }
      throw error;
    });

  if (notification.status === "SENT") return true;

  const transport = getTransport();
  if (!transport) {
    logger.warn("SMTP not configured; email was not sent", {
      template: input.template,
      to: input.to,
      subject: input.subject,
    });
    await markNotificationAttempt(notification.id, {
      status: "FAILED",
      error: "SMTP is not configured.",
    });
    return false;
  }

  try {
    await transport.sendMail({
      from: env.EMAIL_FROM,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    await markNotificationAttempt(notification.id, {
      status: "SENT",
      sentAt: new Date(),
      error: null,
    });
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown SMTP error";
    logger.error("Email delivery failed", { template: input.template, to: input.to, error: message });
    await markNotificationAttempt(notification.id, {
      status: "FAILED",
      error: message.slice(0, 500),
    });
    return false;
  }
}

export function verificationEmail(name: string, url: string) {
  return {
    subject: "Verify your Melo's Spices email",
    text: `Hi ${name},\n\nWelcome to Melo's Spices. Verify your email address to activate your account:\n${url}\n\nThis link expires in 24 hours. If you did not create an account, you can ignore this email.`,
    html: emailLayout(
      "Verify your email",
      `<p style="line-height:1.7;color:#2F3A33;">Hi ${escapeHtml(name)},</p>
       <p style="line-height:1.7;color:#2F3A33;">Welcome to Melo's Spices. Verify your email address to activate your account and place orders.</p>
       <p style="margin:24px 0;"><a href="${escapeHtml(url)}" style="display:inline-block;background:#8A5F1F;color:#fff;text-decoration:none;padding:13px 24px;border-radius:8px;font-weight:600;">Verify my email</a></p>
       <p style="font-size:13px;color:#5F675F;line-height:1.6;">This link expires in 24 hours. If you did not create an account, you can ignore this email.</p>`,
    ),
  };
}

export function passwordResetEmail(name: string, url: string) {
  return {
    subject: "Reset your Melo's Spices password",
    text: `Hi ${name},\n\nWe received a request to reset your password. Use this link within 1 hour:\n${url}\n\nIf you did not request this, ignore this email — your password has not changed.`,
    html: emailLayout(
      "Reset your password",
      `<p style="line-height:1.7;color:#2F3A33;">Hi ${escapeHtml(name)},</p>
       <p style="line-height:1.7;color:#2F3A33;">We received a request to reset your password. This link is valid for one hour.</p>
       <p style="margin:24px 0;"><a href="${escapeHtml(url)}" style="display:inline-block;background:#8A5F1F;color:#fff;text-decoration:none;padding:13px 24px;border-radius:8px;font-weight:600;">Reset my password</a></p>
       <p style="font-size:13px;color:#5F675F;line-height:1.6;">If you did not request this, ignore this email — your password has not changed.</p>`,
    ),
  };
}

export function orderStatusEmail(name: string, orderNumber: string, statusLabel: string, message: string, url: string) {
  return {
    subject: `Order ${orderNumber} — ${statusLabel}`,
    text: `Hi ${name},\n\n${message}\n\nOrder: ${orderNumber}\nStatus: ${statusLabel}\nView your order: ${url}`,
    html: emailLayout(
      `Order ${escapeHtml(orderNumber)}`,
      `<p style="line-height:1.7;color:#2F3A33;">Hi ${escapeHtml(name)},</p>
       <p style="line-height:1.7;color:#2F3A33;">${escapeHtml(message)}</p>
       <div style="background:#E8EEE7;border-radius:10px;padding:16px;margin:20px 0;">
         <p style="margin:0;font-size:13px;color:#5F675F;">Status</p>
         <p style="margin:4px 0 0;font-size:17px;font-weight:600;color:#244B3C;">${escapeHtml(statusLabel)}</p>
       </div>
       <p style="margin:24px 0;"><a href="${escapeHtml(url)}" style="display:inline-block;background:#244B3C;color:#fff;text-decoration:none;padding:13px 24px;border-radius:8px;font-weight:600;">View order</a></p>`,
    ),
  };
}
