import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createEmailVerificationToken(userId: string): Promise<string> {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24); // 24 hours
  await db.transaction(async (tx) => {
    await tx.orm.public.EmailVerificationToken.where({ userId, usedAt: null }).deleteAndCount();
    await tx.orm.public.EmailVerificationToken.create({
      userId,
      tokenHash: hashToken(token),
      expiresAt,
    });
  });
  return token;
}

export async function consumeEmailVerificationToken(token: string): Promise<string | null> {
  const record = await db.orm.public.EmailVerificationToken.where({ tokenHash: hashToken(token) }).first();
  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) return null;

  await db.transaction(async (tx) => {
    await tx.orm.public.EmailVerificationToken.where({ id: record.id }).update({ usedAt: new Date() });
    await tx.orm.public.User.where({ id: record.userId }).update({
      emailVerifiedAt: new Date(),
      status: "ACTIVE",
    });
  });
  return record.userId;
}

export async function createPasswordResetToken(userId: string): Promise<string> {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60); // 1 hour
  await db.transaction(async (tx) => {
    await tx.orm.public.PasswordResetToken.where({ userId, usedAt: null }).deleteAndCount();
    await tx.orm.public.PasswordResetToken.create({
      userId,
      tokenHash: hashToken(token),
      expiresAt,
    });
  });
  return token;
}

export async function findValidResetToken(token: string) {
  const record = await db.orm.public.PasswordResetToken.where({ tokenHash: hashToken(token) })
    .include("user")
    .first();
  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) return null;
  return record;
}
