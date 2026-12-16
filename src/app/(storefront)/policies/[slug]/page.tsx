import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";
import { POLICIES, getPolicy } from "@/lib/policies";

export function generateStaticParams() {
  return Object.keys(POLICIES).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const policy = getPolicy(slug);
  if (!policy) return { title: "Policy not found" };
  return {
    title: policy.title,
    description: policy.description,
    alternates: { canonical: `/policies/${policy.slug}` },
  };
}

const POLICY_LINKS = [
  { href: "/policies/shipping", label: "Shipping & delivery" },
  { href: "/policies/returns", label: "Returns & refunds" },
  { href: "/policies/privacy", label: "Privacy" },
  { href: "/policies/terms", label: "Terms" },
  { href: "/policies/allergens", label: "Allergens" },
];

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const policy = getPolicy(slug);
  if (!policy) notFound();

  return (
    <div className="container py-8 lg:py-12">
      <Breadcrumbs items={[{ label: "Policies", href: "/policies/shipping" }, { label: policy.title }]} />
      <div className="mt-5 grid gap-8 lg:grid-cols-[220px_1fr] lg:gap-12">
        <nav aria-label="Policies" className="lg:sticky lg:top-28 lg:self-start">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Policies</p>
          <ul className="mt-3 space-y-1.5">
            {POLICY_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={
                    link.href === `/policies/${policy.slug}`
                      ? "block rounded-lg bg-forest px-3 py-2 text-[13px] font-semibold text-white"
                      : "block rounded-lg px-3 py-2 text-[13px] text-forest hover:bg-surface hover:text-primary"
                  }
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <article className="max-w-3xl">
          <p className="eyebrow">Melo&apos;s Spices</p>
          <h1 className="mt-2 font-display text-[34px] leading-tight text-forest sm:text-[42px]">
            {policy.title}
          </h1>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">{policy.description}</p>
          <p className="mt-2 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            Last updated {policy.updated}
          </p>

          <div className="mt-8 space-y-8">
            {policy.sections.map((section) => (
              <section key={section.heading}>
                <h2 className="font-display text-xl text-forest">{section.heading}</h2>
                <div className="mt-2 space-y-2.5">
                  {section.body.map((paragraph) => (
                    <p key={paragraph} className="text-[14px] leading-7 text-muted-foreground">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <div className="mt-10 rounded-2xl border border-border bg-surface p-5">
            <p className="font-display text-lg text-forest">Still need help?</p>
            <p className="mt-1 text-sm leading-7 text-muted-foreground">
              Email{" "}
              <a href="mailto:hello@melosspices.com" className="text-primary underline underline-offset-2">
                hello@melosspices.com
              </a>{" "}
              or{" "}
              <Link href="/contact" className="text-primary underline underline-offset-2">
                send us a message
              </Link>
              . Account holders can open a support thread tied to a specific order.
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}
