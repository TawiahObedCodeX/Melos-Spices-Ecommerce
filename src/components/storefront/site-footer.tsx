import Link from "next/link";
import { Instagram, Facebook, Mail, Phone, MapPin, Twitter } from "lucide-react";
import { NewsletterForm } from "@/components/storefront/newsletter-form";
import { BackToTop } from "@/components/storefront/back-to-top";
import type { Models } from "@/prisma/contract";
import type { HeaderCategory } from "@/components/storefront/site-header";

const shopLinks = [
  { href: "/shop", label: "All spices" },
  { href: "/best-sellers", label: "Best sellers" },
  { href: "/new-arrivals", label: "New arrivals" },
  { href: "/offers", label: "Offers" },
  { href: "/gift-sets", label: "Gift sets" },
];

const supportLinks = [
  { href: "/about", label: "Our story" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact us" },
  { href: "/policies/shipping", label: "Shipping" },
  { href: "/policies/returns", label: "Returns & refunds" },
  { href: "/account/support", label: "Support centre" },
];

export function SiteFooter({
  settings,
  categories = [],
}: {
  settings: Models.public_StoreSettings | null;
  categories?: HeaderCategory[];
}) {
  const social = (settings?.socialLinks ?? {}) as {
    instagram?: string;
    facebook?: string;
    twitter?: string;
  };
  const email = settings?.supportEmail ?? "hello@melosspices.com";
  const phone = settings?.supportPhone ?? "+233 20 000 0000";

  return (
    <footer className="mt-20 bg-forest text-cream/70">
      <div className="grain-light">
        <div className="container grid gap-12 py-14 lg:grid-cols-[1.5fr_1fr_1fr_1.15fr] lg:gap-10 lg:py-16">
          <div>
            <Link href="/" className="inline-flex items-center gap-3" aria-label="Melo's Spices home">
              <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-primary text-cream">
                <span className="font-display text-xl leading-none">M</span>
                <span
                  className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-forest bg-accent"
                  aria-hidden="true"
                />
              </span>
              <span className="flex flex-col leading-none">
                <span className="font-display text-[28px] tracking-tight text-cream">Melo&apos;s</span>
                <span className="mt-1 text-[8px] font-semibold uppercase tracking-[0.36em] text-accent">
                  A world of flavour
                </span>
              </span>
            </Link>
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-cream/65">
              Authentic African spices, single-origin whole spices and small-batch blends — milled fresh in
              Accra and packed by hand.
            </p>
            <div className="mt-5 flex items-center gap-3">
              {social.instagram ? (
                <a
                  href={social.instagram}
                  aria-label="Instagram"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-cream/15 text-cream/70 transition-colors hover:border-accent hover:text-accent"
                >
                  <Instagram className="h-4 w-4" />
                </a>
              ) : null}
              {social.facebook ? (
                <a
                  href={social.facebook}
                  aria-label="Facebook"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-cream/15 text-cream/70 transition-colors hover:border-accent hover:text-accent"
                >
                  <Facebook className="h-4 w-4" />
                </a>
              ) : null}
              {social.twitter ? (
                <a
                  href={social.twitter}
                  aria-label="Twitter"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-cream/15 text-cream/70 transition-colors hover:border-accent hover:text-accent"
                >
                  <Twitter className="h-4 w-4" />
                </a>
              ) : null}
              <a
                href={`mailto:${email}`}
                aria-label="Email Melo's Spices"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-cream/15 text-cream/70 transition-colors hover:border-accent hover:text-accent"
              >
                <Mail className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-accent">Shop</p>
            <ul className="mt-4 space-y-2.5">
              {shopLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="inline-flex min-h-8 items-center text-sm text-cream/65 transition-colors hover:text-cream">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-accent">Categories</p>
            <ul className="mt-4 space-y-2.5">
              {(categories.length > 0
                ? categories.slice(0, 6).map((category) => ({
                    href: `/category/${category.slug}`,
                    label: category.name,
                  }))
                : [
                    { href: "/categories", label: "Ground spices" },
                    { href: "/categories", label: "Whole spices" },
                    { href: "/categories", label: "Spice blends" },
                    { href: "/categories", label: "Herbs & seasonings" },
                  ]
              ).map((link) => (
                <li key={link.href + link.label}>
                  <Link href={link.href} className="inline-flex min-h-8 items-center text-sm text-cream/65 transition-colors hover:text-cream">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-accent">Customer care</p>
            <ul className="mt-4 space-y-2.5">
              {supportLinks.slice(0, 5).map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="inline-flex min-h-8 items-center text-sm text-cream/65 transition-colors hover:text-cream">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-5 space-y-2.5 text-sm text-cream/65">
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <a href={`mailto:${email}`} className="hover:text-cream">
                  {email}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <a href={`tel:${phone.replace(/\s/g, "")}`} className="hover:text-cream">
                  {phone}
                </a>
              </p>
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>{settings?.address ?? "18 Oxford Street, Osu, Accra"}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="border-y border-cream/10">
          <div className="container grid gap-6 py-9 md:grid-cols-[1fr_auto] md:items-center md:gap-10">
            <div className="max-w-xl">
              <p className="font-display text-[26px] leading-tight text-cream sm:text-[30px]">
                Notes from the spice kitchen.
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-cream/60">
                Recipes, harvest notes and early access to new blends. No noise.
              </p>
            </div>
            <div className="w-full md:w-[420px]">
              <NewsletterForm tone="dark" />
              <p className="mt-2 text-[10px] leading-relaxed text-cream/40">
                By subscribing you agree to our{" "}
                <Link href="/policies/privacy" className="underline underline-offset-2 hover:text-cream/70">
                  privacy policy
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="container flex flex-col items-center justify-between gap-3 py-6 text-[11px] text-cream/45 sm:flex-row">
        <p>© {new Date().getFullYear()} Melo&apos;s Spices. All rights reserved.</p>
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Link href="/policies/privacy" className="inline-flex min-h-8 items-center py-1 transition-colors hover:text-cream">
            Privacy
          </Link>
          <Link href="/policies/terms" className="inline-flex min-h-8 items-center py-1 transition-colors hover:text-cream">
            Terms
          </Link>
          <Link href="/policies/shipping" className="inline-flex min-h-8 items-center py-1 transition-colors hover:text-cream">
            Delivery
          </Link>
          <span className="hidden h-3 w-px bg-cream/15 sm:block" aria-hidden="true" />
          <span className="text-cream/55">Secure payments by Paystack</span>
          <BackToTop />
        </div>
      </div>
    </footer>
  );
}
