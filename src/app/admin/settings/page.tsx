import type { Metadata } from "next";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { Alert } from "@/components/ui/card";
import { saveSettingsAction } from "@/app/admin/actions";

export const metadata: Metadata = {
  title: "Store settings",
  robots: { index: false, follow: false },
};

const field = "h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none";

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.SETTINGS_MANAGE);
  const query = await searchParams;
  const settings = await db.orm.public.StoreSettings.whereUnique({ id: "default" }).first();

  const paystackConfigured = Boolean(process.env.PAYSTACK_SECRET_KEY && process.env.PAYSTACK_PUBLIC_KEY);
  const openaiConfigured = Boolean(process.env.OPENAI_API_KEY);
  const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);

  return (
    <div>
      <AdminPageHeader
        eyebrow="Settings"
        title="Store settings"
        description="Storefront identity, contact details and feature toggles. Integration credentials are read from environment variables and never stored here."
      />
      <AdminNotice saved={query.saved} error={query.error} />

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <form action={saveSettingsAction} className="space-y-5">
          <input type="hidden" name="returnTo" value="/admin/settings" />
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg text-forest">Identity & contact</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="storeName">Store name</label>
                <input id="storeName" name="storeName" required defaultValue={settings?.storeName ?? "Melo's Spices"} className={field} />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="supportEmail">Support email</label>
                <input id="supportEmail" name="supportEmail" type="email" required defaultValue={settings?.supportEmail ?? "hello@melosspices.com"} className={field} />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="supportPhone">Support phone</label>
                <input id="supportPhone" name="supportPhone" required defaultValue={settings?.supportPhone ?? "+233 20 000 0000"} className={field} />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="address">Studio address</label>
                <input id="address" name="address" defaultValue={settings?.address ?? ""} className={field} />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="announcement">Announcement bar</label>
                <input id="announcement" name="announcement" maxLength={300} defaultValue={settings?.announcement ?? ""} placeholder="Free delivery in Accra over GHS 500" className={field} />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg text-forest">Checkout & features</h2>
            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" htmlFor="freeShippingThreshold">Free shipping threshold (GHS)</label>
                <input id="freeShippingThreshold" name="freeShippingThreshold" type="number" min="0" step="0.01" defaultValue={settings?.freeShippingThreshold ? Number(settings.freeShippingThreshold) : ""} className={field} />
                <p className="mt-1 text-[12px] text-muted-foreground">Leave blank to disable automatic free shipping. Pickup is always free.</p>
              </div>
              <label className="flex items-center gap-2 text-sm text-forest">
                <input type="checkbox" name="paystackEnabled" defaultChecked={settings?.paystackEnabled ?? true} className="h-4 w-4 rounded border-border accent-primary" />
                Enable Paystack card and mobile money payments
              </label>
              <label className="flex items-center gap-2 text-sm text-forest">
                <input type="checkbox" name="codEnabled" defaultChecked={settings?.codEnabled ?? false} className="h-4 w-4 rounded border-border accent-primary" />
                Enable cash on delivery (selected areas only)
              </label>
              <label className="flex items-center gap-2 text-sm text-forest">
                <input type="checkbox" name="aiEnabled" defaultChecked={settings?.aiEnabled ?? true} className="h-4 w-4 rounded border-border accent-primary" />
                Enable the AI shopping assistant
              </label>
            </div>
            <button type="submit" className="mt-5 h-10 rounded-full bg-forest px-6 text-sm font-semibold text-white">Save settings</button>
          </section>
        </form>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg text-forest">Integration status</h2>
            <ul className="mt-3 space-y-2 text-[13px]">
              <li className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Paystack keys</span>
                <span className={paystackConfigured ? "font-semibold text-success" : "font-semibold text-primary"}>{paystackConfigured ? "Configured" : "Not set"}</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">OpenAI key</span>
                <span className={openaiConfigured ? "font-semibold text-success" : "font-semibold text-primary"}>{openaiConfigured ? "Configured" : "Not set — fallback active"}</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">SMTP</span>
                <span className={smtpConfigured ? "font-semibold text-success" : "font-semibold text-primary"}>{smtpConfigured ? "Configured" : "Not set — outbox records failures"}</span>
              </li>
            </ul>
          </section>
          {!paystackConfigured || !smtpConfigured ? (
            <Alert tone="warning" title="Some integrations are placeholders in this environment">
              The code paths are real, but live payments and email require credentials in the environment. Orders and notifications are never marked successful without a real server-side confirmation.
            </Alert>
          ) : null}
          <section className="rounded-2xl border border-border bg-surface p-5 text-[13px] leading-relaxed text-muted-foreground">
            <h2 className="font-display text-lg text-forest">Tax</h2>
            <p className="mt-1">Tax rates live in the tax configuration table and are applied server-side during quote and checkout. The seed sets 0% VAT, configurable without code changes.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
