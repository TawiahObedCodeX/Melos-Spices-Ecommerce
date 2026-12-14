import type { Metadata } from "next";
import Link from "next/link";
import { Clock3, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";
import { ContactForm } from "@/components/storefront/contact-form";

export const metadata: Metadata = {
  title: "Contact us",
  description:
    "Contact Melo's Spices about an order, delivery, ingredients or a return. Our Accra team replies within one business day.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const [user, settings] = await Promise.all([
    getCurrentUser(),
    db.orm.public.StoreSettings.where({ id: "default" }).first().catch(() => null),
  ]);

  const email = settings?.supportEmail ?? "hello@melosspices.com";
  const phone = settings?.supportPhone ?? "+233 20 000 0000";
  const address = settings?.address ?? "18 Oxford Street, Osu, Accra";

  return (
    <div className="container py-8 lg:py-12">
      <Breadcrumbs items={[{ label: "Contact" }]} />
      <div className="mt-5 max-w-2xl border-b border-line pb-7">
        <p className="label-caps">Talk to the team</p>
        <h1 className="mt-2 font-display text-[34px] leading-tight text-forest sm:text-[44px]">
          Questions, orders, or just spice advice
        </h1>
        <p className="mt-3 text-sm leading-7 text-stone">
          We answer every message ourselves. For order-specific help, sign in and use the support centre so
          your conversation stays attached to your account.
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-12">
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="font-display text-xl text-forest">Send a message</h2>
          <p className="mt-1 text-xs text-stone">We reply within one business day, Monday to Friday.</p>
          <div className="mt-5">
            <ContactForm defaultName={user?.name ?? ""} defaultEmail={user?.email ?? ""} />
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="font-display text-lg text-forest">Reach us directly</h2>
            <ul className="mt-3 space-y-3 text-sm text-stone">
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-clay" />
                <a href={`mailto:${email}`} className="break-all hover:text-forest hover:underline">
                  {email}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-clay" />
                <a href={`tel:${phone.replace(/\s/g, "")}`} className="hover:text-forest hover:underline">
                  {phone}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-clay" />
                <span>{address}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-clay" />
                <span>Mon–Fri, 9:00–17:00 GMT. Studio pickup by arrangement.</span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="font-display text-lg text-forest">Faster options</h2>
            <ul className="mt-3 space-y-2 text-[13px]">
              <li>
                <Link href="/faq" className="text-clay hover:underline">
                  Read the FAQ
                </Link>{" "}
                <span className="text-stone">— delivery, returns, allergens and storage.</span>
              </li>
              <li>
                <Link href="/account/support" className="text-clay hover:underline">
                  Support centre
                </Link>{" "}
                <span className="text-stone">— message us against a specific order.</span>
              </li>
              <li>
                <Link href="/policies/returns" className="text-clay hover:underline">
                  Returns & refunds
                </Link>{" "}
                <span className="text-stone">— what qualifies and how it works.</span>
              </li>
            </ul>
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-cream px-3 py-2.5 text-[12px] leading-relaxed text-stone">
              <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" />
              The chat widget in the corner can answer catalogue and order questions, and hand you to a human
              when it cannot.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
