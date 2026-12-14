"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { NAV_LINKS } from "@/lib/constants";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface HeaderUser {
  name: string;
  email: string;
  isStaff: boolean;
}

export function SiteHeader({
  user,
  cartCount,
  announcement,
}: {
  user: HeaderUser | null;
  cartCount: number;
  announcement: string | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [count, setCount] = useState(cartCount);

  useEffect(() => {
    setCount(cartCount);
  }, [cartCount]);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ count: number }>).detail;
      if (detail && typeof detail.count === "number") setCount(detail.count);
    };
    window.addEventListener("melos:cart", handler);
    return () => window.removeEventListener("melos:cart", handler);
  }, []);

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    const term = query.trim();
    if (!term) return;
    router.push(`/search?q=${encodeURIComponent(term)}`);
    setSearchOpen(false);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    toast.success("Signed out");
    setAccountOpen(false);
    router.push("/");
    router.refresh();
  }

  function isActive(href: string) {
    return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <header className="sticky top-0 z-50">
      {announcement ? (
        <div className="border-b border-clay/20 bg-forest px-4 py-2 text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-cream/90">
            {announcement}
          </p>
        </div>
      ) : null}

      <div className="border-b border-line/70 bg-surface/96 shadow-[0_1px_0_rgba(43,36,30,0.04)] backdrop-blur-md supports-[backdrop-filter]:bg-surface/88">
        <div className="container grid h-[76px] grid-cols-[auto_1fr_auto] items-center gap-4 lg:h-[84px]">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line/80 text-forest transition-colors hover:border-forest/20 hover:bg-forest/[0.04] lg:hidden"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link
              href="/"
              className="group flex min-w-0 items-center gap-3"
              aria-label="Melo's Spices home"
            >
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-clay/25 bg-background text-clay transition-transform duration-300 group-hover:scale-[1.03]">
                <span className="font-display text-[18px] leading-none text-forest">M</span>
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-gold" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col leading-none">
                <span className="font-display text-[24px] tracking-tight text-forest transition-colors group-hover:text-clay sm:text-[28px]">
                  Melo&apos;s
                </span>
                <span className="mt-1 flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.38em] text-stone">
                  <span className="hidden h-px w-4 bg-clay/40 sm:inline-block" aria-hidden="true" />
                  <span>Spices</span>
                </span>
              </span>
            </Link>
          </div>

          <nav className="hidden items-center justify-center gap-1 lg:flex" aria-label="Primary">
            {NAV_LINKS.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative px-3 py-2 text-[12px] font-semibold uppercase tracking-[0.16em] transition-colors",
                    active ? "text-forest" : "text-ink/70 hover:text-forest",
                  )}
                >
                  <span>{link.label}</span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-x-3 -bottom-[1px] h-[2px] rounded-full bg-clay transition-transform duration-200",
                      active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100",
                    )}
                  />
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center justify-end gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((open) => !open)}
              className={cn(
                "inline-flex h-10 w-10 items-center justify-center rounded-full text-forest transition-colors hover:bg-forest/[0.05]",
                searchOpen && "bg-forest/[0.06]",
              )}
              aria-label="Search"
              aria-expanded={searchOpen}
            >
              <Search className="h-[18px] w-[18px]" />
            </button>

            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setAccountOpen((open) => !open)}
                className={cn(
                  "inline-flex h-10 items-center gap-1.5 rounded-full px-2.5 text-forest transition-colors hover:bg-forest/[0.05]",
                  accountOpen && "bg-forest/[0.06]",
                )}
                aria-label="Account menu"
                aria-expanded={accountOpen}
              >
                <User className="h-[18px] w-[18px]" />
                <span className="hidden max-w-[96px] truncate text-[12px] font-medium text-ink/75 xl:block">
                  {user ? user.name.split(" ")[0] : "Account"}
                </span>
                <ChevronDown className={cn("h-3.5 w-3.5 text-stone transition-transform", accountOpen && "rotate-180")} />
              </button>
              {accountOpen ? (
                <div className="absolute right-0 top-[calc(100%+12px)] w-60 overflow-hidden rounded-2xl border border-line bg-surface/98 shadow-lift backdrop-blur">
                  {user ? (
                    <>
                      <div className="border-b border-line bg-background/60 px-4 py-3.5">
                        <p className="truncate text-sm font-semibold text-forest">{user.name}</p>
                        <p className="truncate text-xs text-stone">{user.email}</p>
                      </div>
                      <div className="p-2">
                        <Link href="/account" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-ink transition-colors hover:bg-background">
                          <User className="h-4 w-4 text-stone" /> My account
                        </Link>
                        <Link href="/account/orders" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-ink transition-colors hover:bg-background">
                          <ShoppingBag className="h-4 w-4 text-stone" /> Orders
                        </Link>
                        <Link href="/account/wishlist" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-ink transition-colors hover:bg-background">
                          <Heart className="h-4 w-4 text-stone" /> Wishlist
                        </Link>
                        {user.isStaff ? (
                          <Link href="/admin" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-ink transition-colors hover:bg-background">
                            <LayoutDashboard className="h-4 w-4 text-stone" /> Admin
                          </Link>
                        ) : null}
                        <div className="my-1 border-t border-line/80" />
                        <button
                          type="button"
                          onClick={logout}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-clay transition-colors hover:bg-clay/[0.06]"
                        >
                          <LogOut className="h-4 w-4" /> Sign out
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="p-3">
                      <p className="px-2 pb-3 text-xs leading-relaxed text-stone">
                        Sign in to track orders and save your favourites.
                      </p>
                      <Link href="/login" className={cn(buttonVariants({ variant: "primary", size: "sm" }), "w-full justify-center")}>
                        Sign in
                      </Link>
                      <Link href="/register" className="mt-2 block rounded-full px-3 py-2 text-center text-sm font-medium text-forest transition-colors hover:bg-background">
                        Create an account
                      </Link>
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            <Link
              href={user ? "/account/wishlist" : "/login?next=/account/wishlist"}
              className="hidden h-10 w-10 items-center justify-center rounded-full text-forest transition-colors hover:bg-forest/[0.05] sm:inline-flex"
              aria-label="Wishlist"
            >
              <Heart className="h-[18px] w-[18px]" />
            </Link>

            <span className="mx-1 hidden h-6 w-px bg-line/80 lg:block" aria-hidden="true" />

            <Link
              href="/cart"
              className="group relative ml-0.5 inline-flex h-10 items-center gap-2 rounded-full border border-forest/15 bg-background/70 px-3 text-forest transition-all hover:border-forest/30 hover:bg-forest hover:text-cream"
              aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}
            >
              <ShoppingBag className="h-[18px] w-[18px]" />
              <span className="hidden text-[12px] font-semibold tracking-wide sm:inline">Cart</span>
              <span
                className={cn(
                  "inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none transition-colors",
                  count > 0
                    ? "bg-clay text-white group-hover:bg-gold group-hover:text-forest"
                    : "bg-forest/8 text-forest group-hover:bg-cream/20 group-hover:text-cream",
                )}
              >
                {count > 99 ? "99+" : count}
              </span>
            </Link>
          </div>
        </div>

        {searchOpen ? (
          <div className="border-t border-line/70 bg-background/70">
            <form onSubmit={submitSearch} className="container flex items-center gap-3 py-3">
              <div className="flex min-w-0 flex-1 items-center gap-3 rounded-full border border-line bg-surface px-4 py-2 shadow-sm focus-within:border-forest/30 focus-within:ring-2 focus-within:ring-forest/10">
                <Search className="h-4 w-4 shrink-0 text-stone" />
                <input
                  autoFocus
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search spices, blends, gifts…"
                  className="h-8 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-stone/60 focus:outline-none"
                  aria-label="Search products"
                />
              </div>
              <button
                type="submit"
                className="hidden rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-cream transition-colors hover:bg-forest/90 sm:inline-flex"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-stone transition-colors hover:bg-forest/[0.05] hover:text-forest"
              >
                <X className="h-5 w-5" />
              </button>
            </form>
          </div>
        ) : null}
      </div>

      {menuOpen ? (
        <div className="border-b border-line bg-surface/98 shadow-lift backdrop-blur lg:hidden">
          <nav className="container py-4" aria-label="Mobile">
            <p className="px-1 pb-3 text-[10px] font-semibold uppercase tracking-[0.24em] text-stone">
              Menu
            </p>
            <div className="flex flex-col">
              {NAV_LINKS.map((link) => {
                const active = isActive(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center justify-between border-b border-line/60 px-1 py-3.5 text-[15px] font-medium transition-colors",
                      active ? "text-forest" : "text-ink/80 hover:text-forest",
                    )}
                  >
                    <span>{link.label}</span>
                    <span
                      aria-hidden="true"
                      className={cn("h-1.5 w-1.5 rounded-full", active ? "bg-clay" : "bg-line")}
                    />
                  </Link>
                );
              })}
            </div>

            <div className="mt-5 grid gap-2">
              <Link
                href="/shop"
                className={cn(buttonVariants({ variant: "gold", size: "md" }), "w-full justify-center gap-2")}
              >
                Shop the collection <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              </Link>

              {user ? (
                <div className="mt-2 rounded-2xl border border-line bg-background/60 p-3">
                  <p className="px-2 pb-2 text-xs text-stone">
                    Signed in as <span className="font-medium text-forest">{user.name}</span>
                  </p>
                  <div className="grid gap-1">
                    <Link href="/account" className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface">
                      My account
                    </Link>
                    <Link href="/account/orders" className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface">
                      Orders
                    </Link>
                    <Link href="/account/wishlist" className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface">
                      Wishlist
                    </Link>
                    {user.isStaff ? (
                      <Link href="/admin" className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface">
                        Admin dashboard
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={logout}
                      className="rounded-xl px-3 py-2.5 text-left text-sm font-medium text-clay hover:bg-surface"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <Link href="/login" className={cn(buttonVariants({ variant: "primary", size: "md" }), "w-full justify-center")}>
                    Sign in
                  </Link>
                  <Link href="/register" className={cn(buttonVariants({ variant: "secondary", size: "md" }), "w-full justify-center")}>
                    Create account
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
