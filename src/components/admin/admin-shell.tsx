"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Store,
  UserCircle2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/constants";
import { AdminNav, type AdminNavLink } from "@/components/admin/admin-nav";

interface AdminShellProps {
  user: { name: string; email: string; role: string };
  links: AdminNavLink[];
  children: React.ReactNode;
}

function getBreadcrumbs(pathname: string, links: AdminNavLink[]) {
  const crumbs: Array<{ label: string; href?: string }> = [{ label: "Admin", href: "/admin" }];
  if (pathname === "/admin") return [{ label: "Admin", href: "/admin" }, { label: "Dashboard" }];
  const match = [...links]
    .filter((l) => l.href !== "/admin")
    .sort((a, b) => b.href.length - a.href.length)
    .find((l) => pathname === l.href || pathname.startsWith(`${l.href}/`));
  if (match) {
    crumbs.push({ label: match.label, href: match.href });
    if (pathname !== match.href) {
      const tail = pathname.slice(match.href.length + 1).split("/").filter(Boolean);
      if (tail.length > 0) {
        const last = tail[tail.length - 1] ?? "";
        crumbs.push({ label: tail[0] === "new" ? "New" : last.length > 18 ? "Details" : last });
      }
    }
  }
  return crumbs;
}

export function AdminShell({ user, links, children }: AdminShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const crumbs = getBreadcrumbs(pathname, links);
  const roleLabel = ROLE_LABELS[user.role] ?? user.role;
  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

  const sidebarContent = (isCollapsed: boolean, onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-center gap-3 px-5 py-5", isCollapsed && "justify-center px-3")}>
        <Link href="/" className="flex min-w-0 items-center gap-3" aria-label="Back to storefront" onClick={onNavigate}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D6A34A]/15 ring-1 ring-[#D6A34A]/30">
            <span className="font-display text-[18px] leading-none text-[#F0D7A8]">M</span>
          </span>
          {!isCollapsed ? (
            <span className="min-w-0">
              <span className="block font-display text-[20px] leading-none tracking-tight text-cream">Melo&apos;s</span>
              <span className="mt-1 block text-[9px] font-semibold uppercase tracking-[0.32em] text-cream/40">Operations</span>
            </span>
          ) : null}
        </Link>
      </div>

      <div className={cn("mx-4 border-t border-cream/10", isCollapsed && "mx-2")} />

      <div className="flex-1 overflow-y-auto px-3 py-5">
        <AdminNav links={links} collapsed={isCollapsed} onNavigate={onNavigate} />
      </div>

      <div className={cn("border-t border-cream/10 p-3", isCollapsed && "px-2")}>
        {!isCollapsed ? (
          <div className="rounded-xl bg-cream/[0.04] px-3 py-3 ring-1 ring-cream/10">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#B94A32]/25 text-[11px] font-bold tracking-wide text-[#F2D8C9] ring-1 ring-[#B94A32]/30">
                {initials || "U"}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-cream/90">{user.name}</p>
                <p className="truncate text-[11px] text-cream/45">{roleLabel}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex justify-center py-1">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#B94A32]/25 text-[11px] font-bold text-[#F2D8C9] ring-1 ring-[#B94A32]/30"
              title={user.name}
            >
              {initials || "U"}
            </span>
          </div>
        )}
        <Link
          href="/"
          onClick={onNavigate}
          className={cn(
            "mt-3 flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12px] font-medium text-cream/50 transition-colors hover:bg-cream/[0.06] hover:text-cream/85",
            isCollapsed && "justify-center px-2",
          )}
          title={isCollapsed ? "Back to store" : undefined}
        >
          <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!isCollapsed ? <span>Back to store</span> : <span className="sr-only">Back to store</span>}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F1EB] text-forest">
      <div
        className={cn(
          "fixed inset-0 z-40 bg-[#1E1D18]/45 backdrop-blur-[2px] transition-opacity duration-200 lg:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        aria-hidden="true"
        onClick={() => setMobileOpen(false)}
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[280px] bg-[#292820] transition-transform duration-200 lg:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Mobile sidebar"
      >
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="absolute right-3 top-4 inline-flex h-9 w-9 items-center justify-center rounded-lg text-cream/60 hover:bg-cream/10 hover:text-cream"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
        {sidebarContent(false, () => setMobileOpen(false))}
      </aside>

      <div className="flex min-h-screen">
        <aside
          className={cn(
            "sticky top-0 hidden h-screen shrink-0 overflow-y-auto overflow-x-hidden border-r border-[#3A3833] bg-[#292820] transition-[width] duration-200 lg:block",
            collapsed ? "w-[84px]" : "w-[272px]",
          )}
        >
          {sidebarContent(collapsed)}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-[#E6E0D6] bg-[#FBF9F5]/92 backdrop-blur supports-[backdrop-filter]:bg-[#FBF9F5]/80">
            <div className="flex h-16 items-center gap-3 px-4 sm:px-6 xl:px-8">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground hover:text-forest lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                className="hidden h-10 w-10 items-center justify-center rounded-xl border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-surface hover:text-forest lg:inline-flex"
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
              </button>

              <div className="min-w-0 flex-1">
                <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
                  {crumbs.map((crumb, i) => (
                    <span key={`${crumb.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
                      {i > 0 ? <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" aria-hidden="true" /> : null}
                      {crumb.href && i < crumbs.length - 1 ? (
                        <Link href={crumb.href} className="truncate transition-colors hover:text-forest">
                          {crumb.label}
                        </Link>
                      ) : (
                        <span className={cn("truncate", i === crumbs.length - 1 ? "font-medium text-forest" : "")}>{crumb.label}</span>
                      )}
                    </span>
                  ))}
                </nav>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/admin/notifications"
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground transition-colors hover:border-[#D6A34A]/40 hover:text-forest"
                  aria-label="Notifications"
                  title="Notifications"
                >
                  <Bell className="h-[18px] w-[18px]" />
                </Link>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMenuOpen((v) => !v)}
                    className="inline-flex items-center gap-2.5 rounded-xl border border-border bg-surface py-1.5 pl-1.5 pr-3 text-left transition-colors hover:border-primary/25"
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-[11px] font-bold text-primary">
                      {initials || "U"}
                    </span>
                    <span className="hidden sm:block">
                      <span className="block max-w-[140px] truncate text-[13px] font-medium leading-tight text-forest">{user.name}</span>
                      <span className="block text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{roleLabel}</span>
                    </span>
                  </button>
                  {menuOpen ? (
                    <>
                      <button
                        type="button"
                        className="fixed inset-0 z-10 cursor-default"
                        aria-label="Close menu"
                        onClick={() => setMenuOpen(false)}
                      />
                      <div className="absolute right-0 top-full z-20 mt-2 w-60 rounded-2xl border border-border bg-surface p-1.5 shadow-lift" role="menu">
                        <div className="px-3 py-2.5">
                          <p className="truncate text-[13px] font-medium text-forest">{user.name}</p>
                          <p className="truncate text-[12px] text-muted-foreground">{user.email}</p>
                        </div>
                        <div className="my-1 border-t border-border" />
                        <Link
                          href="/account"
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] text-muted-foreground hover:bg-background hover:text-forest"
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                        >
                          <UserCircle2 className="h-4 w-4" /> My account
                        </Link>
                        <Link
                          href="/"
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] text-muted-foreground hover:bg-background hover:text-forest"
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                        >
                          <Store className="h-4 w-4" /> View storefront
                        </Link>
                        <div className="my-1 border-t border-border" />
                        <form action="/api/auth/logout" method="post">
                          <button
                            type="submit"
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] text-error hover:bg-error/5"
                            role="menuitem"
                          >
                            <LogOut className="h-4 w-4" /> Sign out
                          </button>
                        </form>
                      </div>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          </header>

          <main id="main" className="flex-1 px-4 py-6 sm:px-6 lg:px-8 xl:px-10 xl:py-8 2xl:px-12">
            <div className="mx-auto max-w-[1680px]">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
