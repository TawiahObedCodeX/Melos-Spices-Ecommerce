"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Heart,
  LayoutDashboard,
  MapPin,
  MessageCircle,
  Package,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  { href: "/account", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/account/orders", label: "Orders", icon: Package },
  { href: "/account/wishlist", label: "Wishlist", icon: Heart },
  { href: "/account/addresses", label: "Addresses", icon: MapPin },
  { href: "/account/profile", label: "Profile & password", icon: UserRound },
  { href: "/account/support", label: "Support", icon: MessageCircle },
  { href: "/account/notifications", label: "Notifications", icon: Bell },
];

export function AccountNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Account" className="rounded-2xl border border-line bg-surface p-2">
      <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
        {links.map((link) => {
          const active = link.exact
            ? pathname === link.href
            : pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <li key={link.href} className="shrink-0 lg:shrink">
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition-colors",
                  active ? "bg-forest text-cream" : "text-ink hover:bg-cream",
                )}
              >
                <link.icon className={cn("h-4 w-4", active ? "text-gold" : "text-stone")} />
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
