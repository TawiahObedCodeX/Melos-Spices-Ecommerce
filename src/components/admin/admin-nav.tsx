"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export interface AdminNavLink {
  href: string;
  label: string;
  group: string;
}

export function AdminNav({ links }: { links: AdminNavLink[] }) {
  const pathname = usePathname();
  const groups = Array.from(new Set(links.map((link) => link.group)));

  return (
    <nav aria-label="Admin" className="space-y-5">
      {groups.map((group) => (
        <div key={group}>
          <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-cream/45">{group}</p>
          <ul className="mt-2 space-y-1">
            {links
              .filter((link) => link.group === group)
              .map((link) => {
                const active =
                  link.href === "/admin"
                    ? pathname === "/admin"
                    : pathname === link.href || pathname.startsWith(`${link.href}/`);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "block rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                        active
                          ? "bg-background/10 text-cream shadow-[inset_0_0_0_1px_rgba(247,245,240,0.10)]"
                          : "text-cream/68 hover:bg-background/5 hover:text-cream",
                      )}
                    >
                      {link.label}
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
