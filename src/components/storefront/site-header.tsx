"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Truck,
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

export interface HeaderCategory {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  _count: { products: number };
}

export function SiteHeader({
  user,
  cartCount,
  announcement,
  categories = [],
}: {
  user: HeaderUser | null;
  cartCount: number;
  announcement: string | null;
  categories?: HeaderCategory[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [count, setCount] = useState(cartCount);
  const [scrolled, setScrolled] = useState(false);

  const ticker =
    announcement ?? "Free delivery on orders over GHS 500 · Same-day dispatch in Accra before 11:00";

  useEffect(() => {
    setCount(cartCount);
  }, [cartCount]);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ count: number }>).detail;
      if (detail && typeof detail.count === "number") setCount(detail.count);
    };
    window.addEventListener("melos:cart", handler);
    return () => window.removeEventListener("melos:cart", handler);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    const term = query.trim();
    if (!term) return;
    router.push(`/search?q=${encodeURIComponent(term)}`);
    setSearchOpen(false);
    setMenuOpen(false);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    toast.success("Signed out");
    setAccountOpen(false);
    setMenuOpen(false);
    router.push("/");
    router.refresh();
  }

  function isActive(href: string) {
    return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  }

  const topCategories = categories.slice(0, 5);

  return (
    <header className="sticky top-0 z-50">
      {/* Announcement bar */}
      <div className="border-b border-border/70 bg-surface-2 text-forest">
        <div className="container flex min-h-10 items-center justify-center gap-2 overflow-hidden py-2">
          <Truck className="hidden h-3.5 w-3.5 shrink-0 text-primary sm:block" aria-hidden="true" />
          <p className="truncate text-center text-[11px] font-medium tracking-[0.16em] uppercase text-muted-foreground">
            {ticker}
          </p>
          <Link
            href="/offers"
            className="ml-3 hidden shrink-0 items-center gap-1 border-l border-border pl-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary transition-colors hover:text-primary-700 lg:inline-flex"
          >
            Shop offers
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Main navigation */}
      <div
        className={cn(
          "border-b bg-background/96 backdrop-blur-md transition-all duration-300 supports-[backdrop-filter]:bg-background/88",
          scrolled ? "border-border shadow-soft" : "border-border/60",
        )}
      >
        <div className="container grid h-[74px] grid-cols-[auto_1fr_auto] items-center gap-4 lg:h-[86px]">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border text-forest transition-colors hover:border-primary/30 hover:bg-primary/5 lg:hidden"
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link href="/" className="group flex min-w-0 items-center gap-3" aria-label="Melo's Spices home">
              <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-surface text-primary shadow-soft transition-transform duration-300 group-hover:scale-[1.03]">
                <span className="font-display text-[22px] leading-none">M</span>
              </span>
              <span className="flex min-w-0 flex-col leading-none">
                <span className="font-display text-[26px] tracking-tight text-forest transition-colors group-hover:text-primary sm:text-[30px]">
                  Melo&apos;s
                </span>
                <span className="mt-1 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.34em] text-muted-foreground">
                  <span>Spices</span>
                  <span className="hidden h-px w-4 bg-accent sm:inline-block" aria-hidden="true" />
                  <span className="hidden text-muted-foreground sm:inline">Spice Boutique</span>
                </span>
              </span>
            </Link>
          </div>

          <nav className="hidden items-center justify-center gap-0.5 lg:flex" aria-label="Primary">
            {NAV_LINKS.map((link) => {
              const active = isActive(link.href);
              const hasMenu = link.href === "/shop" && topCategories.length > 0;
              return (
                <div key={link.href} className="group relative">
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative inline-flex items-center gap-1 px-3.5 py-2.5 text-[12px] font-semibold uppercase tracking-[0.18em] transition-colors xl:text-[12px]",
                      active ? "text-primary" : "text-forest/75 hover:text-primary",
                    )}
                  >
                    <span>{link.label}</span>
                    {hasMenu ? (
                      <ChevronDown
                        className="h-3 w-3 text-muted-foreground transition-transform duration-200 group-hover:rotate-180 group-focus-within:rotate-180"
                        aria-hidden="true"
                      />
                    ) : null}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute inset-x-3 -bottom-[1px] h-[2px] rounded-full bg-primary transition-transform duration-200",
                        active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100",
                      )}
                    />
                  </Link>

                  {hasMenu ? (
                    <div className="pointer-events-none absolute left-1/2 top-full z-50 w-[480px] -translate-x-1/2 pt-3 opacity-0 transition-all duration-200 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                      <div className="overflow-hidden rounded-2xl border border-border bg-surface p-2 shadow-lift">
                        <div className="grid grid-cols-[1.1fr_0.9fr] gap-1">
                          <div className="p-2">
                            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                              Shop by category
                            </p>
                            {topCategories.map((category) => (
                              <Link
                                key={category.id}
                                href={`/category/${category.slug}`}
                                className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium text-forest transition-colors hover:bg-background hover:text-primary"
                              >
                                <span className="truncate">{category.name}</span>
                                <span className="text-[11px] tabular-nums text-muted-foreground">
                                  {category._count.products}
                                </span>
                              </Link>
                            ))}
                          </div>
                          <div className="relative m-1 flex flex-col justify-between overflow-hidden rounded-xl bg-sand p-5 text-forest">
                            <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                            <div className="mt-6">
                              <p className="font-display text-xl leading-tight">The full collection</p>
                              <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                                Every spice, blend and gift set in one place.
                              </p>
                              <Link
                                href="/shop"
                                className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary hover:text-primary-700"
                              >
                                Shop all
                                <ChevronRight className="h-3 w-3" aria-hidden="true" />
                              </Link>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </nav>

          <div className="flex items-center justify-end gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen((open) => !open)}
              className={cn(
                "inline-flex h-10 w-10 items-center justify-center rounded-full text-forest transition-colors hover:bg-primary/5 hover:text-primary",
                searchOpen && "bg-primary/5 text-primary",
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
                  "inline-flex h-10 items-center gap-1.5 rounded-full px-2.5 text-forest transition-colors hover:bg-primary/5 hover:text-primary",
                  accountOpen && "bg-primary/5 text-primary",
                )}
                aria-label="Account menu"
                aria-expanded={accountOpen}
              >
                <User className="h-[18px] w-[18px]" />
                <span className="hidden max-w-[96px] truncate text-[12px] font-medium text-forest/75 xl:block">
                  {user ? user.name.split(" ")[0] : "Account"}
                </span>
                <ChevronDown className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", accountOpen && "rotate-180")} />
              </button>
              {accountOpen ? (
                <>
                  <button
                    type="button"
                    aria-label="Close account menu"
                    className="fixed inset-0 z-40 cursor-default"
                    onClick={() => setAccountOpen(false)}
                  />
                  <div className="absolute right-0 top-[calc(100%+12px)] z-50 w-60 overflow-hidden rounded-2xl border border-border bg-surface shadow-lift">
                    {user ? (
                      <>
                        <div className="border-b border-border bg-background/60 px-4 py-3.5">
                          <p className="truncate text-sm font-semibold text-forest">{user.name}</p>
                          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                        </div>
                        <div className="p-2">
                          <Link href="/account" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-forest transition-colors hover:bg-background hover:text-primary">
                            <User className="h-4 w-4 text-muted-foreground" /> My account
                          </Link>
                          <Link href="/account/orders" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-forest transition-colors hover:bg-background hover:text-primary">
                            <ShoppingBag className="h-4 w-4 text-muted-foreground" /> Orders
                          </Link>
                          <Link href="/account/wishlist" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-forest transition-colors hover:bg-background hover:text-primary">
                            <Heart className="h-4 w-4 text-muted-foreground" /> Wishlist
                          </Link>
                          {user.isStaff ? (
                            <Link href="/admin" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-forest transition-colors hover:bg-background hover:text-primary">
                              <LayoutDashboard className="h-4 w-4 text-muted-foreground" /> Admin
                            </Link>
                          ) : null}
                          <div className="my-1 border-t border-border/80" />
                          <button
                            type="button"
                            onClick={logout}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-primary transition-colors hover:bg-primary/[0.06]"
                          >
                            <LogOut className="h-4 w-4" /> Sign out
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="p-3">
                        <p className="px-2 pb-3 text-xs leading-relaxed text-muted-foreground">
                          Sign in to track orders and save your favourites.
                        </p>
                        <Link href="/login" className={cn(buttonVariants({ variant: "primary", size: "sm" }), "w-full justify-center")}>
                          Sign in
                        </Link>
                        <Link href="/register" className="mt-2 block rounded-full px-3 py-2 text-center text-sm font-medium text-primary transition-colors hover:bg-background">
                          Create an account
                        </Link>
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>

            <Link
              href={user ? "/account/wishlist" : "/login?next=/account/wishlist"}
              className="hidden h-10 w-10 items-center justify-center rounded-full text-forest transition-colors hover:bg-primary/5 hover:text-primary sm:inline-flex"
              aria-label="Wishlist"
            >
              <Heart className="h-[18px] w-[18px]" />
            </Link>

            <span className="mx-1 hidden h-6 w-px bg-border/80 lg:block" aria-hidden="true" />

            <Link
              href="/cart"
              className="group relative ml-0.5 inline-flex h-10 items-center gap-2 rounded-full bg-primary px-3.5 text-white shadow-soft transition-all hover:bg-primary-700"
              aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}
            >
              <ShoppingCart className="h-[18px] w-[18px]" />
              <span className="hidden text-[12px] font-semibold tracking-wide sm:inline">Cart</span>
              <span
                key={count}
                className={cn(
                  "inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none",
                  count > 0 ? "animate-cart-pop bg-white text-primary" : "bg-white/20 text-white",
                )}
              >
                {count > 99 ? "99+" : count}
              </span>
            </Link>
          </div>
        </div>

        {searchOpen ? (
          <div className="border-t border-border/70 bg-background/80">
            <form onSubmit={submitSearch} className="container flex items-center gap-3 py-3">
              <div className="flex min-w-0 flex-1 items-center gap-3 rounded-full border border-border bg-surface px-4 py-2 shadow-sm focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/10">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                <input
                  autoFocus
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search spices, blends, gifts…"
                  className="h-8 min-w-0 flex-1 bg-transparent text-sm text-forest placeholder:text-muted-foreground/70 focus:outline-none"
                  aria-label="Search products"
                />
              </div>
              <button
                type="submit"
                className="hidden rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-700 sm:inline-flex"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary/5 hover:text-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </form>
          </div>
        ) : null}
      </div>

      {/* Mobile drawer */}
      <div
        className={cn(
          "fixed inset-0 z-[60] lg:hidden",
          menuOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
        aria-hidden={!menuOpen}
      >
        <button
          type="button"
          tabIndex={menuOpen ? 0 : -1}
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
          className={cn(
            "absolute inset-0 bg-forest/50 backdrop-blur-sm transition-opacity duration-300",
            menuOpen ? "opacity-100" : "opacity-0",
          )}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Site menu"
          className={cn(
            "absolute inset-y-0 left-0 flex w-[86%] max-w-[370px] flex-col bg-background shadow-lift transition-transform duration-300 ease-out",
            menuOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <Link href="/" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-primary/20 bg-surface text-primary">
                <span className="font-display text-lg leading-none">M</span>
              </span>
              <span className="flex flex-col leading-none">
                <span className="font-display text-[21px] text-forest">Melo&apos;s</span>
                <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.32em] text-muted-foreground">
                  Spices
                </span>
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border text-forest transition-colors hover:bg-primary/5"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5">
            <form onSubmit={submitSearch} className="mb-5">
              <div className="flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-2">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search spices, blends, gifts…"
                  className="h-7 min-w-0 flex-1 bg-transparent text-sm text-forest placeholder:text-muted-foreground/60 focus:outline-none"
                  aria-label="Search products"
                />
              </div>
            </form>

            <nav aria-label="Mobile">
              {NAV_LINKS.map((link) => {
                const active = isActive(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center justify-between border-b border-border/70 py-3.5 font-display text-[21px] leading-none transition-colors",
                      active ? "text-primary" : "text-forest hover:text-primary",
                    )}
                  >
                    {link.label}
                    <ChevronRight
                      className={cn("h-4 w-4", active ? "text-primary" : "text-muted-foreground/60")}
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </nav>

            {topCategories.length > 0 ? (
              <div className="mt-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                  Shop by category
                </p>
                <div className="mt-2 grid grid-cols-1 gap-1">
                  {topCategories.map((category) => (
                    <Link
                      key={category.id}
                      href={`/category/${category.slug}`}
                      className="flex items-center justify-between rounded-xl px-2 py-2 text-[13px] font-medium text-forest transition-colors hover:bg-surface hover:text-primary"
                    >
                      {category.name}
                      <span className="text-[12px] tabular-nums text-muted-foreground">
                        {category._count.products}
                      </span>
                    </Link>
                  ))}
                  <Link
                    href="/categories"
                    className="mt-1 inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary hover:text-primary-700"
                  >
                    All categories <ChevronRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ) : null}

            <div className="mt-6 grid gap-2">
              <Link
                href="/shop"
                className={cn(buttonVariants({ variant: "primary", size: "md" }), "w-full justify-center gap-2")}
              >
                Shop our spices <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              </Link>

              {user ? (
                <div className="mt-2 rounded-2xl border border-border bg-surface p-3">
                  <p className="px-2 pb-2 text-xs text-muted-foreground">
                    Signed in as <span className="font-medium text-forest">{user.name}</span>
                  </p>
                  <div className="grid gap-1">
                    <Link href="/account" className="rounded-xl px-3 py-2.5 text-sm font-medium text-forest hover:bg-background">
                      My account
                    </Link>
                    <Link href="/account/orders" className="rounded-xl px-3 py-2.5 text-sm font-medium text-forest hover:bg-background">
                      Orders
                    </Link>
                    <Link href="/account/wishlist" className="rounded-xl px-3 py-2.5 text-sm font-medium text-forest hover:bg-background">
                      Wishlist
                    </Link>
                    {user.isStaff ? (
                      <Link href="/admin" className="rounded-xl px-3 py-2.5 text-sm font-medium text-forest hover:bg-background">
                        Admin dashboard
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={logout}
                      className="rounded-xl px-3 py-2.5 text-left text-sm font-medium text-primary hover:bg-background"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <Link href="/login" className={cn(buttonVariants({ variant: "outline", size: "md" }), "w-full justify-center")}>
                    Sign in
                  </Link>
                  <Link href="/register" className={cn(buttonVariants({ variant: "primary", size: "md" }), "w-full justify-center")}>
                    Create account
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-border px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">Melo&apos;s Spices</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Carefully selected spices · Secure Paystack checkout
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
