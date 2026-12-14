import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Leaf, PackageCheck, Sun, Users } from "lucide-react";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";
import { SectionHeading } from "@/components/storefront/section-heading";

export const metadata: Metadata = {
  title: "Our story",
  description:
    "Melo's Spices is an Accra spice house sourcing single-origin spices and milling small-batch blends for cooks across Ghana.",
  alternates: { canonical: "/about" },
};

const values = [
  {
    icon: Sun,
    title: "Harvest first",
    body: "We buy in small lots when the crop is at its best, then pack quickly so the volatile oils that carry aroma are still intact when the jar reaches you.",
  },
  {
    icon: Leaf,
    title: "Nothing hiding",
    body: "No anti-caking agents, no fillers, no added colour. Every blend lists what is in it, and every whole spice lists where it grew.",
  },
  {
    icon: PackageCheck,
    title: "Packed to keep",
    body: "Glass jars, tight seals and batch codes. Grind whole spices when you cook, not months before, and the difference is immediate.",
  },
  {
    icon: Users,
    title: "Built for real kitchens",
    body: "Our blends are tested in home kitchens and small restaurants around Accra — not in a lab. If it does not earn a place on the stove, we do not sell it.",
  },
];

export default function AboutPage() {
  return (
    <div>
      <div className="relative min-h-[380px] overflow-hidden bg-forest sm:min-h-[460px]">
        <Image
          src="/images/about-spices.jpg"
          alt="Spices arranged on a table at Melo's Spices"
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-linear-to-t from-forest via-forest/45 to-forest/20" />
        <div className="container relative z-10 flex min-h-[380px] flex-col justify-end py-12 sm:min-h-[460px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">Our story</p>
          <h1 className="mt-2 max-w-2xl font-display text-[38px] leading-[1.08] text-cream sm:text-[54px]">
            A spice house built around the way Ghana cooks.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-7 text-cream/75">
            Melo&apos;s began with a simple frustration: the pepper in the cupboard smelled like dust, and the
            jollof spice tasted of salt. We started milling our own, in small batches, and never stopped.
          </p>
        </div>
      </div>

      <div className="container py-10 lg:py-14">
        <Breadcrumbs items={[{ label: "Our story" }]} />

        <div className="mt-8 grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          <div className="prose-spice space-y-5 text-[15px] leading-8">
            <p>
              We are a small team in Accra with a shared obsession: ingredients that taste like something.
              Our whole spices are sourced from growers and importers we can name — Tellicherry pepper from
              the Malabar coast, Ceylon cinnamon from the south of Sri Lanka, nutmeg and cloves from
              Zanzibar and Indonesia.
            </p>
            <p>
              The blends are ours. Jollof, suya, shito base and berbere are mixed in the proportions we
              actually use at home, then tested until they hold up in a pot of rice or a tray of grilled
              chicken. We do not chase trends with a new blend every month; the shelf changes when a harvest
              or a genuinely better idea arrives.
            </p>
            <p>
              Everything is packed in glass in our Osu studio, labelled with a batch code and a pack date.
              We ship across Ghana and, through our courier partners, internationally. If you are ever
              unsure which jar to buy, ask us — the chat in the corner reaches a real person or a grounded
              catalogue assistant, not a generic script.
            </p>
          </div>

          <div className="relative min-h-[320px] overflow-hidden rounded-3xl bg-sand">
            <Image
              src="/images/story-cinnamon.jpg"
              alt="Cinnamon quills being handled in the Melo's Spices kitchen"
              fill
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="object-cover"
            />
          </div>
        </div>

        <section className="mt-16">
          <p className="label-caps">What we stand for</p>
          <h2 className="mt-2 font-display text-[30px] leading-tight text-forest sm:text-[38px]">
            Four rules we do not bend
          </h2>
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            {values.map((value) => (
              <div key={value.title} className="rounded-2xl border border-line bg-surface p-5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-forest/8 text-forest">
                  <value.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-3 font-display text-xl text-forest">{value.title}</h3>
                <p className="mt-1.5 text-sm leading-7 text-stone">{value.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-16 rounded-3xl bg-cream p-6 sm:p-10">
          <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-center">
            <div>
              <p className="label-caps">Visit the studio</p>
              <h2 className="mt-2 font-display text-[28px] leading-tight text-forest sm:text-[34px]">
                Come smell before you buy.
              </h2>
              <p className="mt-2 max-w-lg text-sm leading-7 text-stone">
                Our Osu studio is open for pickup and tasting on weekdays. Order online and choose pickup at
                checkout, or come in and ask what is freshest this week.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/contact"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-cream transition-colors hover:bg-primary-700"
                >
                  Contact us <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/shop"
                  className="inline-flex h-11 items-center rounded-full border border-forest/25 px-5 text-sm font-semibold text-forest hover:bg-forest/5"
                >
                  Browse the pantry
                </Link>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl bg-surface p-4">
                <dt className="text-stone">Founded</dt>
                <dd className="mt-1 font-display text-2xl text-forest">2019</dd>
              </div>
              <div className="rounded-xl bg-surface p-4">
                <dt className="text-stone">Kitchen</dt>
                <dd className="mt-1 font-display text-2xl text-forest">Osu, Accra</dd>
              </div>
              <div className="rounded-xl bg-surface p-4">
                <dt className="text-stone">Spices on shelf</dt>
                <dd className="mt-1 font-display text-2xl text-forest">18</dd>
              </div>
              <div className="rounded-xl bg-surface p-4">
                <dt className="text-stone">Delivering to</dt>
                <dd className="mt-1 font-display text-2xl text-forest">Ghana + intl.</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="mt-16">
          <SectionHeading
            eyebrow="Keep exploring"
            title="From the same kitchen"
            href="/best-sellers"
            linkLabel="Shop best sellers"
          />
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <Link href="/categories" className="rounded-2xl border border-line bg-surface p-5 hover:border-forest/30">
              <p className="font-display text-lg text-forest">Browse by category</p>
              <p className="mt-1 text-sm text-stone">Seven shelves, from whole spices to gift sets.</p>
            </Link>
            <Link href="/policies/shipping" className="rounded-2xl border border-line bg-surface p-5 hover:border-forest/30">
              <p className="font-display text-lg text-forest">Delivery & returns</p>
              <p className="mt-1 text-sm text-stone">Timelines, charges and how to start a return.</p>
            </Link>
            <Link href="/contact" className="rounded-2xl border border-line bg-surface p-5 hover:border-forest/30">
              <p className="font-display text-lg text-forest">Talk to us</p>
              <p className="mt-1 text-sm text-stone">Questions about a blend, an allergen or an order.</p>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
