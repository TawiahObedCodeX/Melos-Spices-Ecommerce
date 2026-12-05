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
    <header className="sticky top-0 z-50 border-b border-line/80 bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85">
      {announcement ? (
        <div className="bg-forest px-4 py-2 text-center text-[11px] font-medium tracking-wide text-cream/90">
          {announcement}
        </div>
      ) : null}

      <div className="container flex h-[72px] items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-forest hover:bg-forest/5 lg:hidden"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link href="/" className="group flex shrink-0 flex-col leading-none" aria-label="Melo's Spices home">
            <span className="font-display text-[26px] tracking-tight text-forest transition-colors group-hover:text-clay">
              Melo&apos;s
            </span>
            <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.42em] text-stone">
              Spices
            </span>
          </Link>
        </div>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={cn(
                "rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors",
                isActive(link.href)
                  ? "bg-forest/8 text-forest"
                  : "text-ink/75 hover:bg-forest/5 hover:text-forest",
              )}
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/shop"
            className={cn(buttonVariants({ variant: "gold", size: "sm" }), "ml-2 gap-1.5")}
          >
            Buy Now
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          </Link>
        </nav>

        <div className="flex items-center justify-end gap-0.5">
          <button
            type="button"
            onClick={() => setSearchOpen((open) => !open)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-forest hover:bg-forest/5"
            aria-label="Search"
            aria-expanded={searchOpen}
          >
            <Search className="h-[18px] w-[18px]" />
          </button>

          <div className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setAccountOpen((open) => !open)}
              className="flex h-9 items-center gap-1 rounded-full px-2 text-forest hover:bg-forest/5"
              aria-label="Account menu"
              aria-expanded={accountOpen}
            >
              <User className="h-[18px] w-[18px]" />
              <ChevronDown className="h-3 w-3 text-stone" />
            </button>
            {accountOpen ? (
              <div className="absolute right-0 top-11 w-56 overflow-hidden rounded-2xl border border-line bg-surface shadow-lift">
                {user ? (
                  <>
                    <div className="border-b border-line px-4 py-3">
                      <p className="truncate text-sm font-semibold text-forest">{user.name}</p>
                      <p className="truncate text-xs text-stone">{user.email}</p>
                    </div>
                    <div className="p-1.5">
                      <Link href="/account" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink hover:bg-background">
                        <User className="h-4 w-4 text-stone" /> My account
                      </Link>
                      <Link href="/account/orders" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink hover:bg-background">
                        <ShoppingBag className="h-4 w-4 text-stone" /> Orders
                      </Link>
                      <Link href="/account/wishlist" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink hover:bg-background">
                        <Heart className="h-4 w-4 text-stone" /> Wishlist
                      </Link>
                      {user.isStaff ? (
                        <Link href="/admin" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink hover:bg-background">
                          <LayoutDashboard className="h-4 w-4 text-stone" /> Admin
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        onClick={logout}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-clay hover:bg-background"
                      >
                        <LogOut className="h-4 w-4" /> Sign out
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="p-1.5">
                    <Link href="/login" className="block rounded-lg px-3 py-2 text-sm font-medium text-forest hover:bg-background">
                      Sign in
                    </Link>
                    <Link href="/register" className="block rounded-lg px-3 py-2 text-sm text-ink hover:bg-background">
                      Create an account
                    </Link>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <Link
            href={user ? "/account/wishlist" : "/login?next=/account/wishlist"}
            className="hidden h-9 w-9 items-center justify-center rounded-full text-forest hover:bg-forest/5 sm:flex"
            aria-label="Wishlist"
          >
            <Heart className="h-[18px] w-[18px]" />
          </Link>

          <Link
            href="/cart"
            className="relative ml-0.5 flex h-9 w-9 items-center justify-center rounded-full text-forest hover:bg-forest/5"
            aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}
          >
            <ShoppingBag className="h-[19px] w-[19px]" />
            {count > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-clay px-1 text-[10px] font-bold text-white">
                {count > 99 ? "99+" : count}
              </span>
            ) : null}
          </Link>
        </div>
      </div>

      {searchOpen ? (
        <div className="border-t border-line bg-surface">
          <form onSubmit={submitSearch} className="container flex items-center gap-3 py-3">
            <Search className="h-5 w-5 text-stone" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search spices, blends, gifts…"
              className="h-10 min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-stone/60 focus:outline-none"
              aria-label="Search products"
            />
            <button type="submit" className="rounded-full bg-forest px-5 py-2 text-sm font-semibold text-cream">
              Search
            </button>
            <button type="button" onClick={() => setSearchOpen(false)} aria-label="Close search" className="p-1 text-stone">
              <X className="h-5 w-5" />
            </button>
          </form>
        </div>
      ) : null}

      {menuOpen ? (
        <div className="border-t border-line bg-surface lg:hidden">
          <nav className="container flex flex-col py-3" aria-label="Mobile">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3 py-3 text-sm font-medium transition-colors",
                  isActive(link.href) ? "bg-forest/8 text-forest" : "text-ink hover:bg-background",
                )}
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-4 flex flex-col gap-2 pb-4">
              <Link
                href="/shop"
                className={cn(buttonVariants({ variant: "gold", size: "md" }), "w-full gap-2")}
              >
                Buy Now <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              </Link>
              {user ? (
                <>
                  <Link href="/account" className="rounded-full border border-forest/25 px-4 py-2.5 text-center text-sm font-semibold text-forest">
                    My account
                  </Link>
                  {user.isStaff ? (
                    <Link href="/admin" className="rounded-full border border-forest/25 px-4 py-2.5 text-center text-sm font-semibold text-forest">
                      Admin dashboard
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    onClick={logout}
                    className="rounded-full border border-clay/30 px-4 py-2.5 text-center text-sm font-semibold text-clay"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link href="/login" className="rounded-full bg-forest px-4 py-2.5 text-center text-sm font-semibold text-cream">
                    Sign in
                  </Link>
                  <Link href="/register" className="rounded-full border border-forest/25 px-4 py-2.5 text-center text-sm font-semibold text-forest">
                    Create account
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
