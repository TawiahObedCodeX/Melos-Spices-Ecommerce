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
      <div className="mx-auto mt-5 max-w-2xl border-b border-border pb-8 text-center">
        <p className="eyebrow">Talk to the team</p>
        <h1 className="mt-3 font-display text-display-md text-forest">
          Questions, orders, or spice advice.
        </h1>
        <p className="mt-4 text-[15px] leading-8 text-muted-foreground">
          We answer every message ourselves. For order-specific help, sign in and use the support centre so
          your conversation stays attached to your account.
        </p>
      </div>

      <div className="mx-auto mt-8 w-full max-w-2xl space-y-8">
        <section className="rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft sm:p-7">
          <h2 className="font-display text-[30px] text-forest">Send a message</h2>
          <p className="mt-2 text-sm text-muted-foreground">We reply within one business day, Monday to Friday.</p>
          <div className="mt-5">
            <ContactForm defaultName={user?.name ?? ""} defaultEmail={user?.email ?? ""} />
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft">
            <h2 className="font-display text-[28px] text-forest">Reach us directly</h2>
            <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <a href={`mailto:${email}`} className="break-all hover:text-forest hover:underline">
                  {email}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <a href={`tel:${phone.replace(/\s/g, "")}`} className="hover:text-forest hover:underline">
                  {phone}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>{address}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>Mon–Fri, 9:00–17:00 GMT. Studio pickup by arrangement.</span>
              </li>
            </ul>
          </div>

          <div className="rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft">
            <h2 className="font-display text-[28px] text-forest">Faster options</h2>
            <ul className="mt-4 space-y-3 text-[13px] leading-6">
              <li>
                <Link href="/faq" className="text-primary hover:underline">
                  Read the FAQ
                </Link>{" "}
                <span className="text-muted-foreground">— delivery, returns, allergens and storage.</span>
              </li>
              <li>
                <Link href="/account/support" className="text-primary hover:underline">
                  Support centre
                </Link>{" "}
                <span className="text-muted-foreground">— message us against a specific order.</span>
              </li>
              <li>
                <Link href="/policies/returns" className="text-primary hover:underline">
                  Returns & refunds
                </Link>{" "}
                <span className="text-muted-foreground">— what qualifies and how it works.</span>
              </li>
            </ul>
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-background px-3 py-2.5 text-[12px] leading-relaxed text-muted-foreground">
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
