"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Boxes,
  CreditCard,
  FileText,
  LayoutDashboard,
  Package,
  ReceiptText,
  RefreshCcw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tags,
  TicketPercent,
  Truck,
  Users,
  Bell,
  Bot,
  LifeBuoy,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface AdminNavLink {
  href: string;
  label: string;
  group: string;
}

const ICONS: Record<string, LucideIcon> = {
  "/admin": LayoutDashboard,
  "/admin/analytics": BarChart3,
  "/admin/reports": FileText,
  "/admin/orders": ShoppingBag,
  "/admin/refunds": RefreshCcw,
  "/admin/payments": CreditCard,
  "/admin/products": Package,
  "/admin/categories": Tags,
  "/admin/inventory": Boxes,
  "/admin/promotions": TicketPercent,
  "/admin/reviews": Star,
  "/admin/customers": Users,
  "/admin/staff": ShieldCheck,
  "/admin/support": LifeBuoy,
  "/admin/chatbot": Bot,
  "/admin/notifications": Bell,
  "/admin/shipping": Truck,
  "/admin/settings": Settings,
  "/admin/audit": ReceiptText,
};

const GROUP_ORDER = ["Overview", "Commerce", "Catalogue", "Marketing", "People", "Service", "Settings"];

export function AdminNav({
  links,
  collapsed = false,
  onNavigate,
}: {
  links: AdminNavLink[];
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const groups = Array.from(new Set(links.map((link) => link.group))).sort(
    (a, b) => (GROUP_ORDER.indexOf(a) === -1 ? 99 : GROUP_ORDER.indexOf(a)) - (GROUP_ORDER.indexOf(b) === -1 ? 99 : GROUP_ORDER.indexOf(b)),
  );

  return (
    <nav aria-label="Admin navigation" className={cn("space-y-5", collapsed && "space-y-4")}>
      {groups.map((group) => (
        <div key={group}>
          {!collapsed ? (
            <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-cream/40">{group}</p>
          ) : (
            <div className="mx-3 mb-2 border-t border-cream/10" aria-hidden="true" />
          )}
          <ul className="mt-2 space-y-1">
            {links
              .filter((link) => link.group === group)
              .map((link) => {
                const active =
                  link.href === "/admin"
                    ? pathname === "/admin"
                    : pathname === link.href || pathname.startsWith(`${link.href}/`);
                const Icon = ICONS[link.href] ?? LayoutDashboard;
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? link.label : undefined}
                      className={cn(
                        "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-200",
                        active
                          ? "bg-cream/12 text-cream shadow-[inset_0_0_0_1px_rgba(247,245,240,0.12)]"
                          : "text-cream/62 hover:bg-cream/[0.06] hover:text-cream",
                        collapsed && "justify-center px-2",
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-[18px] w-[18px] shrink-0 transition-colors",
                          active ? "text-[#E6B07A]" : "text-cream/45 group-hover:text-cream/80",
                        )}
                        aria-hidden="true"
                      />
                      {!collapsed ? <span className="truncate">{link.label}</span> : <span className="sr-only">{link.label}</span>}
                      {active && !collapsed ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#D6A34A]" aria-hidden="true" /> : null}
                    </Link>
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
