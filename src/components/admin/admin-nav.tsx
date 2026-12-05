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
          <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-cream/40">{group}</p>
          <ul className="mt-1.5 space-y-0.5">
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
                        "block rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-cream/10 text-cream"
                          : "text-cream/65 hover:bg-cream/5 hover:text-cream",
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
