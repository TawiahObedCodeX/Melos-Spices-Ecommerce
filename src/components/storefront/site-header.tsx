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
      <div className="bg-primary text-cream">
        <div className="container flex h-9 items-center justify-center gap-2 overflow-hidden">
          <Truck className="hidden h-3.5 w-3.5 shrink-0 text-accent sm:block" aria-hidden="true" />
          <p className="truncate text-[12px] font-semibold uppercase tracking-[0.18em] text-center sm:text-[12px]">
            {ticker}
          </p>
          <Link
            href="/offers"
            className="ml-3 hidden shrink-0 items-center gap-1 border-l border-cream/25 pl-3 text-[12px] font-semibold uppercase tracking-[0.16em] text-accent transition-colors hover:text-cream lg:inline-flex"
          >
            Shop offers
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Main navigation */}
      <div
        className={cn(
          "border-b bg-background/95 backdrop-blur-md transition-shadow duration-300 supports-[backdrop-filter]:bg-background/85",
          scrolled ? "border-border/80 shadow-soft" : "border-border/50",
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
              <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-cream shadow-soft transition-transform duration-300 group-hover:scale-[1.04]">
                <span className="font-display text-[21px] leading-none">M</span>
                <span
                  className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-accent"
                  aria-hidden="true"
                />
              </span>
              <span className="flex min-w-0 flex-col leading-none">
                <span className="font-display text-[25px] tracking-tight text-forest transition-colors group-hover:text-primary sm:text-[29px]">
                  Melo&apos;s
                </span>
                <span className="mt-1 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.34em] text-stone sm:text-[12px]">
                  <span>Spices</span>
                  <span className="hidden h-px w-4 bg-secondary sm:inline-block" aria-hidden="true" />
                  <span className="hidden text-secondary sm:inline">World of flavour</span>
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
                      active ? "text-primary" : "text-ink/70 hover:text-primary",
                    )}
                  >
                    <span>{link.label}</span>
                    {hasMenu ? (
                      <ChevronDown
                        className="h-3 w-3 text-stone transition-transform duration-200 group-hover:rotate-180 group-focus-within:rotate-180"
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
                            <p className="px-3 pb-2 text-[12px] font-semibold uppercase tracking-[0.22em] text-stone">
                              Shop by shelf
                            </p>
                            {topCategories.map((category) => (
                              <Link
                                key={category.id}
                                href={`/category/${category.slug}`}
                                className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-background hover:text-primary"
                              >
                                <span className="truncate">{category.name}</span>
                                <span className="text-[12px] tabular-nums text-stone">
                                  {category._count.products}
                                </span>
                              </Link>
                            ))}
                          </div>
                          <div className="relative m-1 flex flex-col justify-between overflow-hidden rounded-xl bg-forest p-4 text-cream">
                            <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                            <div className="mt-6">
                              <p className="font-display text-lg leading-tight">The full pantry</p>
                              <p className="mt-1 text-[12px] leading-relaxed text-cream/65">
                                Every jar, blend and gift set in one place.
                              </p>
                              <Link
                                href="/shop"
                                className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold uppercase tracking-[0.16em] text-accent hover:text-cream"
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
                <span className="hidden max-w-[96px] truncate text-[12px] font-medium text-ink/75 xl:block">
                  {user ? user.name.split(" ")[0] : "Account"}
                </span>
                <ChevronDown className={cn("h-3.5 w-3.5 text-stone transition-transform", accountOpen && "rotate-180")} />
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
                          <p className="truncate text-xs text-stone">{user.email}</p>
                        </div>
                        <div className="p-2">
                          <Link href="/account" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-ink transition-colors hover:bg-background hover:text-primary">
                            <User className="h-4 w-4 text-stone" /> My account
                          </Link>
                          <Link href="/account/orders" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-ink transition-colors hover:bg-background hover:text-primary">
                            <ShoppingBag className="h-4 w-4 text-stone" /> Orders
                          </Link>
                          <Link href="/account/wishlist" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-ink transition-colors hover:bg-background hover:text-primary">
                            <Heart className="h-4 w-4 text-stone" /> Wishlist
                          </Link>
                          {user.isStaff ? (
                            <Link href="/admin" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-ink transition-colors hover:bg-background hover:text-primary">
                              <LayoutDashboard className="h-4 w-4 text-stone" /> Admin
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
                        <p className="px-2 pb-3 text-xs leading-relaxed text-stone">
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
              className="group relative ml-0.5 inline-flex h-10 items-center gap-2 rounded-full bg-forest px-3 text-cream transition-all hover:bg-primary"
              aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}
            >
              <ShoppingCart className="h-[18px] w-[18px]" />
              <span className="hidden text-[12px] font-semibold tracking-wide sm:inline">Cart</span>
              <span
                key={count}
                className={cn(
                  "inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[12px] font-bold leading-none",
                  count > 0 ? "animate-cart-pop bg-accent text-forest-900" : "bg-cream/15 text-cream",
                )}
              >
                {count > 99 ? "99+" : count}
              </span>
            </Link>
          </div>
        </div>

        {searchOpen ? (
          <div className="border-t border-border/70 bg-background/70">
            <form onSubmit={submitSearch} className="container flex items-center gap-3 py-3">
              <div className="flex min-w-0 flex-1 items-center gap-3 rounded-full border border-border bg-surface px-4 py-2 shadow-sm focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/15">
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
                className="hidden rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-cream transition-colors hover:bg-primary-700 sm:inline-flex"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-stone transition-colors hover:bg-primary/5 hover:text-primary"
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
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-cream">
                <span className="font-display text-lg leading-none">M</span>
              </span>
              <span className="flex flex-col leading-none">
                <span className="font-display text-[21px] text-forest">Melo&apos;s</span>
                <span className="mt-0.5 text-[12px] font-semibold uppercase tracking-[0.32em] text-stone">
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
                <Search className="h-4 w-4 shrink-0 text-stone" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search the pantry…"
                  className="h-7 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-stone/60 focus:outline-none"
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
                      className={cn("h-4 w-4", active ? "text-primary" : "text-stone/60")}
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </nav>

            {topCategories.length > 0 ? (
              <div className="mt-5">
                <p className="text-[12px] font-semibold uppercase tracking-[0.24em] text-stone">
                  Shop by shelf
                </p>
                <div className="mt-2 grid grid-cols-1 gap-1">
                  {topCategories.map((category) => (
                    <Link
                      key={category.id}
                      href={`/category/${category.slug}`}
                      className="flex items-center justify-between rounded-xl px-2 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-surface hover:text-primary"
                    >
                      {category.name}
                      <span className="text-[12px] tabular-nums text-stone">
                        {category._count.products}
                      </span>
                    </Link>
                  ))}
                  <Link
                    href="/categories"
                    className="mt-1 inline-flex items-center gap-1 px-2 py-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-secondary hover:text-primary"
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
                  <p className="px-2 pb-2 text-xs text-stone">
                    Signed in as <span className="font-medium text-forest">{user.name}</span>
                  </p>
                  <div className="grid gap-1">
                    <Link href="/account" className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-background">
                      My account
                    </Link>
                    <Link href="/account/orders" className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-background">
                      Orders
                    </Link>
                    <Link href="/account/wishlist" className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-background">
                      Wishlist
                    </Link>
                    {user.isStaff ? (
                      <Link href="/admin" className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-background">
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
            <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-stone">Milled in Accra</p>
            <p className="mt-1 text-xs leading-relaxed text-stone">
              Free delivery over GHS 500 · Secure Paystack checkout
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
