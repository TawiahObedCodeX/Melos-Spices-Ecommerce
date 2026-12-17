import { requireStaffPage, userHasPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { AdminShell } from "@/components/admin/admin-shell";
import type { AdminNavLink } from "@/components/admin/admin-nav";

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
    <AdminShell user={{ name: user.name, email: user.email, role: user.role }} links={links}>
      {children}
    </AdminShell>
  );
}
