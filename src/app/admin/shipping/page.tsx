import type { Metadata } from "next";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { Badge } from "@/components/ui/card";
import { formatMoney } from "@/lib/utils";
import { saveShippingMethodAction, toggleShippingMethodAction } from "@/app/admin/actions";

export const metadata: Metadata = {
  title: "Shipping",
  robots: { index: false, follow: false },
};

const field = "h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-[13px] focus:border-primary focus:outline-none";

export default async function AdminShippingPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; edit?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.SHIPPING_MANAGE);
  const query = await searchParams;

  const [zones, methods] = await Promise.all([
    db.orm.public.ShippingZone.orderBy((z) => z.name.asc())
      .include("methods", (m) => m.count())
      .all(),
    db.orm.public.ShippingMethod.orderBy((m) => m.price.asc())
      .include("zone", (z) => z.select("name"))
      .all(),
  ]);
  const editing = query.edit ? methods.find((method) => method.id === query.edit) : null;

  return (
    <div>
      <AdminPageHeader
        eyebrow="Settings"
        title="Shipping"
        description="Zones group regions; methods set the price and delivery window customers see at checkout. Pickup methods are always free."
      />
      <AdminNotice saved={query.saved} error={query.error} />

      <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <div className="min-w-0 space-y-5">
          <section className="overflow-hidden rounded-2xl border border-border bg-surface">
            <div className="border-b border-border px-5 py-3.5">
              <h2 className="font-display text-lg text-forest">Methods</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[13px]">
                <thead className="bg-background text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Method</th>
                    <th className="px-3 py-3 font-semibold">Zone</th>
                    <th className="px-3 py-3 font-semibold">Window</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 text-right font-semibold">Price</th>
                    <th className="px-4 py-3 text-right font-semibold" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {methods.map((method) => (
                    <tr key={method.id} className="hover:bg-background/80">
                      <td className="px-4 py-3">
                        <p className="font-medium text-forest">{method.name}</p>
                        <p className="font-mono text-[12px] text-muted-foreground">{method.code}{method.isPickup ? " · pickup" : ""}</p>
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">{method.zone?.name ?? "—"}</td>
                      <td className="px-3 py-3 text-muted-foreground">{method.minDays}–{method.maxDays} days</td>
                      <td className="px-3 py-3">
                        <Badge tone={method.isActive ? "success" : "warning"}>{method.isActive ? "Active" : "Paused"}</Badge>
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-forest">{method.isPickup ? "Free" : formatMoney(Number(method.price))}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <a href={`/admin/shipping?edit=${method.id}`} className="rounded-full border border-border px-2.5 py-1 text-[12px] font-semibold text-forest hover:bg-primary/5">Edit</a>
                          <form action={toggleShippingMethodAction}>
                            <input type="hidden" name="id" value={method.id} />
                            <input type="hidden" name="returnTo" value="/admin/shipping" />
                            <input type="hidden" name="isActive" value={method.isActive ? "false" : "true"} />
                            <button type="submit" className="rounded-full border border-border px-2.5 py-1 text-[12px] font-medium text-muted-foreground hover:text-forest">
                              {method.isActive ? "Pause" : "Activate"}
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg text-forest">Zones</h2>
            <ul className="mt-3 divide-y divide-border text-[13px]">
              {zones.map((zone) => (
                <li key={zone.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-medium text-forest">{zone.name}</p>
                    <p className="text-[12px] text-muted-foreground">{(zone.regions ?? []).join(", ") || (zone.countries ?? []).join(", ")}</p>
                  </div>
                  <span className="text-[12px] text-muted-foreground">{zone.methods} methods</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12px] text-muted-foreground">Zones are seeded from the regional structure. Add or edit regions in the database if your coverage changes.</p>
          </section>
        </div>

        <section className="min-w-0 rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-display text-lg text-forest">{editing ? `Edit ${editing.name}` : "New method"}</h2>
          <form action={saveShippingMethodAction} className="mt-4 space-y-3">
            {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
            <input type="hidden" name="returnTo" value="/admin/shipping" />
            <div>
              <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="name">Name</label>
              <input id="name" name="name" required defaultValue={editing?.name ?? ""} className={field} />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="code">Code</label>
              <input id="code" name="code" required defaultValue={editing?.code ?? ""} className={`${field} font-mono uppercase`} />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="zoneId">Zone</label>
              <select id="zoneId" name="zoneId" required defaultValue={editing?.zoneId ?? zones[0]?.id ?? ""} className={field}>
                {zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="description">Description</label>
              <input id="description" name="description" defaultValue={editing?.description ?? ""} className={field} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="price">Price</label>
                <input id="price" name="price" type="number" min="0" step="0.01" required defaultValue={editing ? Number(editing.price) : 0} className={field} />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="minDays">Min days</label>
                <input id="minDays" name="minDays" type="number" min="0" required defaultValue={editing?.minDays ?? 1} className={field} />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="maxDays">Max days</label>
                <input id="maxDays" name="maxDays" type="number" min="0" required defaultValue={editing?.maxDays ?? 5} className={field} />
              </div>
            </div>
            <div className="flex gap-4 pt-1">
              <label className="flex items-center gap-2 text-[13px] text-forest">
                <input type="checkbox" name="isActive" defaultChecked={editing ? editing.isActive : true} className="h-4 w-4 rounded border-border accent-primary" />
                Active
              </label>
              <label className="flex items-center gap-2 text-[13px] text-forest">
                <input type="checkbox" name="isPickup" defaultChecked={editing?.isPickup ?? false} className="h-4 w-4 rounded border-border accent-primary" />
                Pickup (free)
              </label>
            </div>
            <div className="flex gap-2 pt-1">
              <button type="submit" className="h-10 rounded-full bg-forest px-5 text-sm font-semibold text-white">{editing ? "Save method" : "Create method"}</button>
              {editing ? <a href="/admin/shipping" className="inline-flex h-10 items-center rounded-full border border-border px-4 text-sm text-muted-foreground">Cancel</a> : null}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
