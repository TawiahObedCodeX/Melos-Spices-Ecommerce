import type { Metadata } from "next";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { Badge } from "@/components/ui/card";
import { ROLE_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";
import { createStaffAction, updateStaffRoleAction } from "@/app/admin/actions";

export const metadata: Metadata = {
  title: "Staff",
  robots: { index: false, follow: false },
};

const field = "h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-[13px] focus:border-primary focus:outline-none";

export default async function AdminStaffPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const actor = await requireStaffPage(PERMISSIONS.STAFF_MANAGE);
  const query = await searchParams;

  const staff = await db.orm.public.User.where({ deletedAt: null })
    .where((u) => u.role.some((r) => r.name.neq("CUSTOMER")))
    .orderBy((u) => u.createdAt.asc())
    .include("role")
    .all();

  return (
    <div>
      <AdminPageHeader
        eyebrow="People"
        title="Staff & permissions"
        description="Staff accounts and the role that governs their access. Roles map to granular permissions enforced on every server action and API route."
      />
      <AdminNotice saved={query.saved} error={query.error} />

      <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[13px]">
              <thead className="bg-background text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Staff member</th>
                  <th className="px-3 py-3 font-semibold">Role</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Last login</th>
                  <th className="px-4 py-3 text-right font-semibold" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {staff.map((member) => (
                  <tr key={member.id} className="hover:bg-background/80">
                    <td className="px-4 py-3">
                      <p className="font-medium text-forest">{member.name}</p>
                      <p className="text-[12px] text-muted-foreground">{member.email}</p>
                    </td>
                    <td className="px-3 py-3">
                      <form action={updateStaffRoleAction} className="flex flex-wrap items-center gap-1.5">
                        <input type="hidden" name="userId" value={member.id} />
                        <input type="hidden" name="returnTo" value="/admin/staff" />
                        <select name="role" defaultValue={member.role.name} disabled={member.id === actor.id} className={`${field} min-w-[130px] disabled:opacity-60`}>
                          {["SUPER_ADMIN", "ADMIN", "INVENTORY_MANAGER", "ORDER_MANAGER", "CUSTOMER_SUPPORT"].map((role) => (
                            <option key={role} value={role}>{ROLE_LABELS[role] ?? role}</option>
                          ))}
                        </select>
                        <select name="status" defaultValue={member.status} disabled={member.id === actor.id} className={`${field} min-w-[100px] disabled:opacity-60`}>
                          <option value="ACTIVE">Active</option>
                          <option value="SUSPENDED">Suspended</option>
                        </select>
                        <button type="submit" disabled={member.id === actor.id} className="h-9 rounded-lg bg-forest px-3 text-[12px] font-semibold text-cream disabled:opacity-40">
                          Save
                        </button>
                      </form>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={member.status === "ACTIVE" ? "success" : member.status === "SUSPENDED" ? "error" : "warning"}>
                        {member.status.replace("_", " ").toLowerCase()}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-[12px] text-muted-foreground">{member.lastLoginAt ? formatDateTime(member.lastLoginAt) : "Never"}</td>
                    <td className="px-4 py-3 text-right text-[12px] text-muted-foreground">
                      {member.id === actor.id ? "You" : formatDateTime(member.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-display text-lg text-forest">Add a staff account</h2>
          <p className="mt-0.5 text-[12px] text-muted-foreground">The account is created verified and active. Share the temporary password securely; they can change it after signing in.</p>
          <form action={createStaffAction} className="mt-4 space-y-3">
            <input type="hidden" name="returnTo" value="/admin/staff" />
            <div>
              <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="name">Full name</label>
              <input id="name" name="name" required className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="email">Email</label>
              <input id="email" name="email" type="email" required className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="password">Temporary password</label>
              <input id="password" name="password" type="password" required minLength={8} className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="role">Role</label>
              <select id="role" name="role" defaultValue="CUSTOMER_SUPPORT" className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none">
                <option value="ORDER_MANAGER">Order Manager</option>
                <option value="INVENTORY_MANAGER">Inventory Manager</option>
                <option value="CUSTOMER_SUPPORT">Customer Support</option>
                <option value="ADMIN">Admin</option>
                <option value="SUPER_ADMIN">Super Admin</option>
              </select>
            </div>
            <button type="submit" className="h-10 w-full rounded-full bg-forest text-sm font-semibold text-white">Create staff account</button>
          </form>
        </section>
      </div>
    </div>
  );
}
