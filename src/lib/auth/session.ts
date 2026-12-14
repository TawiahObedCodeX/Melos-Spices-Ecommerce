import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { env, isProduction } from "@/lib/env";
import { hashToken, randomToken } from "@/lib/auth/tokens";
import { forbidden, unauthorized } from "@/lib/errors";
import { isStaffRole, type PermissionKey } from "@/lib/auth/permissions";

const SESSION_COOKIE = env.SESSION_COOKIE_NAME;
const SESSION_TTL_MS = env.SESSION_TTL_HOURS * 60 * 60 * 1000;

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  status: string;
  emailVerifiedAt: Date | null;
  role: string;
  permissions: Set<string>;
  isStaff: boolean;
}

function cookieOptions(expires: Date) {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax" as const,
    path: "/",
    expires,
  };
}

export async function createSession(userId: string, meta?: { ip?: string; userAgent?: string }) {
  const raw = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.orm.public.Session.create({
    userId,
    tokenHash: hashToken(raw),
    expiresAt,
    ip: meta?.ip,
    userAgent: meta?.userAgent?.slice(0, 400),
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, raw, cookieOptions(expiresAt));
  return raw;
}

export async function destroyCurrentSession() {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE)?.value;
  if (raw) {
    await db.orm.public.Session.where({ tokenHash: hashToken(raw) })
      .updateAndCount({ revokedAt: new Date() })
      .catch(() => undefined);
  }
  cookieStore.set(SESSION_COOKIE, "", { ...cookieOptions(new Date(0)), maxAge: 0 });
}

export async function revokeAllSessions(userId: string) {
  await db.orm.public.Session.where({ userId, revokedAt: null }).updateAndCount({
    revokedAt: new Date(),
  });
}

async function loadUserFromCookie(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE)?.value;
  if (!raw) return null;

  const session = await db.orm.public.Session.where({ tokenHash: hashToken(raw) })
    .include("user", (u) =>
      u.include("role", (r) => r.include("permissions", (p) => p.include("permission"))),
    )
    .first();

  if (!session || session.revokedAt || session.expiresAt.getTime() < Date.now()) return null;
  const user = session.user;
  if (!user || user.deletedAt || user.status === "DELETED" || user.status === "SUSPENDED") {
    return null;
  }
  const role = user.role;
  if (!role) return null;

  const permissions = new Set(
    role.permissions.map((entry) => entry.permission?.key).filter((key): key is string => Boolean(key)),
  );

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    role: role.name,
    permissions,
    isStaff: isStaffRole(role.name),
  };
}

/** Cached per request so layouts/pages do not issue duplicate session queries. */
export const getCurrentUser = cache(loadUserFromCookie);

export async function getRequestMeta() {
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-for");
  return {
    ip: forwarded?.split(",")[0]?.trim() ?? headerStore.get("x-real-ip") ?? undefined,
    userAgent: headerStore.get("user-agent") ?? undefined,
  };
}

export function userHasPermission(user: SessionUser | null, permission: PermissionKey): boolean {
  if (!user) return false;
  if (user.role === "SUPER_ADMIN" || user.role === "ADMIN") return true;
  return user.permissions.has(permission);
}

export async function requireUser(nextPath = "/account"): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

export async function requireApiUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  return user;
}

export async function requirePermission(permission: PermissionKey): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  if (!userHasPermission(user, permission)) throw forbidden();
  return user;
}

export async function requireStaffPage(permission: PermissionKey): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent("/admin")}`);
  if (!user.isStaff) redirect("/");
  if (!userHasPermission(user, permission)) redirect("/admin?denied=1");
  return user;
}
