import Link from "next/link";
import { Instagram, Facebook, Mail, Phone, MapPin } from "lucide-react";
import { NewsletterForm } from "@/components/storefront/newsletter-form";
import { BackToTop } from "@/components/storefront/back-to-top";
import type { Models } from "@/prisma/contract";

const columns = [
  {
    title: "Shop",
    links: [
      { href: "/shop", label: "All spices" },
      { href: "/categories", label: "Categories" },
      { href: "/best-sellers", label: "Best sellers" },
      { href: "/new-arrivals", label: "New arrivals" },
      { href: "/offers", label: "Offers" },
      { href: "/gift-sets", label: "Gift sets" },
    ],
  },
  {
    title: "Information",
    links: [
      { href: "/about", label: "Our story" },
      { href: "/faq", label: "FAQ" },
      { href: "/contact", label: "Contact us" },
      { href: "/policies/shipping", label: "Shipping" },
      { href: "/policies/returns", label: "Returns & refunds" },
      { href: "/account/support", label: "Support centre" },
    ],
  },
];

export function SiteFooter({ settings }: { settings: Models.public_StoreSettings | null }) {
  const social = (settings?.socialLinks ?? {}) as { instagram?: string; facebook?: string };
  const email = settings?.supportEmail ?? "hello@melosspices.com";
  const phone = settings?.supportPhone ?? "+233 20 000 0000";

  return (
    <footer className="mt-20 border-t border-line bg-background text-stone">
      <div className="container grid gap-12 py-14 lg:grid-cols-[1.4fr_1fr_1fr_0.9fr] lg:gap-8">
        <div>
          <Link href="/" className="inline-flex flex-col leading-none">
            <span className="font-display text-[28px] tracking-tight text-forest">Melo&apos;s</span>
            <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.42em] text-stone">Spices</span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-stone">
            Single-origin spices, small-batch blends and considered gifts. Milled fresh in Accra, delivered with care.
          </p>
          <p className="mt-5 max-w-xs text-[12px] leading-relaxed text-stone/90">
            A premium botanical spice house for cooks who read the label and taste the difference.
          </p>
        </div>

        {columns.map((column) => (
          <div key={column.title}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-forest">{column.title}</p>
            <ul className="mt-4 space-y-2.5">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-stone transition-colors hover:text-clay">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-forest">Connect</p>
          <div className="mt-4 space-y-2.5 text-sm text-stone">
            <p className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-clay" aria-hidden="true" />
              <a href={`mailto:${email}`} className="hover:text-clay">
                {email}
              </a>
            </p>
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0 text-clay" aria-hidden="true" />
              <a href={`tel:${phone.replace(/\s/g, "")}`} className="hover:text-clay">
                {phone}
              </a>
            </p>
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-clay" aria-hidden="true" />
              <span>{settings?.address ?? "18 Oxford Street, Osu, Accra"}</span>
            </p>
          </div>
          <div className="mt-4 flex items-center gap-3">
            {social.instagram ? (
              <a href={social.instagram} aria-label="Instagram" className="text-forest transition-colors hover:text-clay">
                <Instagram className="h-5 w-5" />
              </a>
            ) : null}
            {social.facebook ? (
              <a href={social.facebook} aria-label="Facebook" className="text-forest transition-colors hover:text-clay">
                <Facebook className="h-5 w-5" />
              </a>
            ) : null}
            <Link href="/login" className="text-sm font-medium text-forest hover:text-clay">
              Sign in
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container grid gap-6 py-8 md:grid-cols-2 md:items-center">
          <div>
            <p className="font-display text-lg text-forest">Notes from the spice kitchen</p>
            <p className="mt-1 text-sm text-stone">
              Recipes, harvest notes and early access. No noise.
            </p>
          </div>
          <div className="md:justify-self-end md:w-full md:max-w-sm">
            <NewsletterForm />
          </div>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container flex flex-col items-center justify-between gap-3 py-5 text-xs text-stone sm:flex-row">
          <p>© {new Date().getFullYear()} Melo&apos;s Spices. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <span>Secure payments by Paystack</span>
            <span className="hidden sm:inline text-line">·</span>
            <span className="font-medium text-forest">Melo&apos;s Spices</span>
            <BackToTop />
          </div>
        </div>
      </div>
    </footer>
  );
}
