import Link from "next/link";
import { requireStaffPage, userHasPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { AdminNav, type AdminNavLink } from "@/components/admin/admin-nav";
import { Badge } from "@/components/ui/card";
import { ROLE_LABELS } from "@/lib/constants";

export const dynamic = "force-dynamic";

const ALL_LINKS: Array<AdminNavLink & { permission: string }> = [
  { href: "/admin", label: "Dashboard", group: "Overview", permission: PERMISSIONS.DASHBOARD_VIEW },
  { href: "/admin/analytics", label: "Analytics", group: "Overview", permission: PERMISSIONS.ANALYTICS_VIEW },
  { href: "/admin/reports", label: "Reports", group: "Overview", permission: PERMISSIONS.REPORTS_VIEW },
  { href: "/admin/orders", label: "Orders", group: "Commerce", permission: PERMISSIONS.ORDERS_VIEW },
  { href: "/admin/refunds", label: "Refunds", group: "Commerce", permission: PERMISSIONS.REFUNDS_VIEW },
  { href: "/admin/payments", label: "Payments", group: "Commerce", permission: PERMISSIONS.PAYMENTS_VIEW },
  { href: "/admin/products", label: "Products", group: "Catalogue", permission: PERMISSIONS.PRODUCTS_MANAGE },
  { href: "/admin/categories", label: "Categories", group: "Catalogue", permission: PERMISSIONS.CATEGORIES_MANAGE },
  { href: "/admin/inventory", label: "Inventory", group: "Catalogue", permission: PERMISSIONS.INVENTORY_VIEW },
  { href: "/admin/promotions", label: "Coupons", group: "Marketing", permission: PERMISSIONS.PROMOTIONS_MANAGE },
  { href: "/admin/reviews", label: "Reviews", group: "Marketing", permission: PERMISSIONS.REVIEWS_MODERATE },
  { href: "/admin/customers", label: "Customers", group: "People", permission: PERMISSIONS.CUSTOMERS_VIEW },
  { href: "/admin/staff", label: "Staff", group: "People", permission: PERMISSIONS.STAFF_MANAGE },
  { href: "/admin/support", label: "Support", group: "Service", permission: PERMISSIONS.SUPPORT_VIEW },
  { href: "/admin/chatbot", label: "Chatbot", group: "Service", permission: PERMISSIONS.CHATBOT_MANAGE },
  { href: "/admin/notifications", label: "Notifications", group: "Service", permission: PERMISSIONS.NOTIFICATIONS_VIEW },
  { href: "/admin/shipping", label: "Shipping", group: "Settings", permission: PERMISSIONS.SHIPPING_MANAGE },
  { href: "/admin/settings", label: "Store settings", group: "Settings", permission: PERMISSIONS.SETTINGS_MANAGE },
  { href: "/admin/audit", label: "Audit log", group: "Settings", permission: PERMISSIONS.AUDIT_VIEW },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaffPage(PERMISSIONS.DASHBOARD_VIEW);
  const links = ALL_LINKS.filter((link) => userHasPermission(user, link.permission as never)).map(
    ({ href, label, group }) => ({ href, label, group }),
  );

  return (
    <div className="min-h-screen flex-1 bg-background">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <aside className="bg-forest text-cream lg:sticky lg:top-0 lg:h-screen lg:w-[260px] lg:shrink-0 lg:overflow-y-auto">
          <div className="flex items-center justify-between gap-4 px-5 py-4 lg:block lg:py-5">
            <Link href="/" className="flex flex-col leading-none" aria-label="Back to storefront">
              <span className="font-display text-[22px] tracking-tight text-cream">Melo&apos;s</span>
              <span className="mt-0.5 text-[12px] font-semibold uppercase tracking-[0.4em] text-cream/50">
                Admin
              </span>
            </Link>
            <div className="text-right lg:mt-4 lg:text-left">
              <p className="text-sm font-medium text-cream/80">{user.name}</p>
              <p className="text-[13px] text-cream/45">{ROLE_LABELS[user.role] ?? user.role}</p>
            </div>
          </div>

          <details className="group border-t border-cream/10 lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3 text-[13px] font-semibold uppercase tracking-[0.18em] text-cream/70 [&::-webkit-details-marker]:hidden">
              Admin menu
              <span aria-hidden="true" className="text-cream/40 transition-transform group-open:rotate-180">
                ▾
              </span>
            </summary>
            <div className="px-2 pb-5">
              <AdminNav links={links} />
              <div className="mt-5 px-3">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-cream/55 hover:text-cream"
                >
                  ← Back to store
                </Link>
              </div>
            </div>
          </details>

          <div className="hidden border-t border-cream/10 px-2 py-4 lg:block">
            <AdminNav links={links} />
            <div className="mt-6 px-3">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-cream/55 hover:text-cream"
              >
                ← Back to store
              </Link>
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-border bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Operations</p>
              <p className="font-display text-[28px] leading-none text-forest">Melo&apos;s Spices</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="forest">{ROLE_LABELS[user.role] ?? user.role}</Badge>
              <Link
                href="/account"
                className="hidden rounded-full border border-border bg-surface px-3 py-1.5 text-sm font-medium text-forest hover:border-primary/30 hover:text-primary sm:inline-block"
              >
                My account
              </Link>
            </div>
          </header>
          <main id="main" className="px-4 py-6 sm:px-6 lg:px-8 xl:px-10 xl:py-8 2xl:px-12 2xl:pb-10">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
