import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Clock3, Leaf, MapPin, PackageCheck, Quote, Sparkles, Sun, Users } from "lucide-react";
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

const milestones = [
  {
    year: "2019",
    title: "One stubborn frustration",
    body: "The pepper in the cupboard smelled like dust and the jollof spice tasted of salt. We started milling our own, in small batches, for our own kitchens first.",
  },
  {
    year: "2021",
    title: "Blends earned their place",
    body: "Jollof, suya, shito base and berbere were mixed in the proportions we actually cook with, then tested in pots of rice and trays of grilled chicken across Accra.",
  },
  {
    year: "Today",
    title: "Still packed by hand in Osu",
    body: "Whole spices from growers and importers we can name, packed in glass with a batch code and a pack date, then shipped across Ghana and beyond.",
  },
];

const studioFacts = [
  { icon: MapPin, label: "Kitchen", value: "Osu, Accra" },
  { icon: Clock3, label: "Founded", value: "2019" },
  { icon: Leaf, label: "On the shelf", value: "18 spices" },
  { icon: Sparkles, label: "Delivering to", value: "Ghana + intl." },
];

export default function AboutPage() {
  return (
    <div className="overflow-hidden bg-background">
      {/* 1 — Hero */}
      <section className="relative border-b border-border bg-background">
        <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-accent/10 blur-3xl" aria-hidden="true" />
        <div className="container grid items-center gap-10 py-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:py-20">
          <div className="max-w-2xl">
            <p className="eyebrow">Our story</p>
            <h1 className="mt-4 font-display text-display-lg text-forest">
              A spice house built around the way Ghana cooks.
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-8 text-muted-foreground">
              Melo&apos;s began with a simple frustration: the pepper in the cupboard smelled like dust, and the
              jollof spice tasted of salt. We started milling our own, in small batches, and never stopped.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-primary-700"
              >
                Shop the collection <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/categories"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-6 py-3 text-sm font-semibold text-forest transition hover:border-primary/30 hover:bg-primary/5"
              >
                Explore the collection
              </Link>
            </div>
            <dl className="mt-10 flex flex-wrap gap-x-8 gap-y-4 border-t border-border pt-6">
              <div>
                <dt className="font-display text-2xl text-primary">2019</dt>
                <dd className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Started in Osu</dd>
              </div>
              <div>
                <dt className="font-display text-2xl text-primary">Small batch</dt>
                <dd className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Every single jar</dd>
              </div>
            </dl>
          </div>

          <div className="relative min-h-[340px] overflow-hidden rounded-[1.5rem] border border-border sm:min-h-[440px] lg:min-h-[600px]">
            <Image
              src="/images/melos/ginger-garlic-mix.png"
              alt="Spices arranged on a table at Melo's Spices"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 45vw"
              className="object-cover"
            />
            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-forest/80 px-4 py-3 text-white backdrop-blur-sm">
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em]">Freshly milled in Accra</p>
              <p className="text-[12px] text-white/70">Ground when you cook, not months before</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2 — How it started */}
      <section className="container py-14 lg:py-20">
        <SectionHeading
          eyebrow="How it started"
          title="Better spices, one jar at a time."
          description="We are a small team in Accra with a shared obsession: ingredients that taste like something."
        />
        <div className="mt-12 grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div className="relative min-h-[360px] overflow-hidden rounded-[1.5rem] border border-border shadow-soft sm:min-h-[440px]">
            <Image
              src="/images/melos/rosemary-powder.png"
              alt="Cinnamon quills being handled in the Melo's Spices kitchen"
              fill
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="object-cover"
            />
            <div className="absolute -bottom-5 -right-5 hidden rounded-2xl bg-accent px-5 py-4 text-forest shadow-lift sm:block">
              <p className="font-display text-3xl leading-none">100%</p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.14em]">Small-batch packed</p>
            </div>
          </div>

          <div>
            <div className="relative space-y-8">
              <div className="absolute bottom-3 left-[11px] top-3 w-px bg-border/70" aria-hidden="true" />
              {milestones.map((milestone) => (
                <div key={milestone.year} className="relative pl-9">
                  <span className="absolute -left-9 top-1 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-background shadow-soft">
                    <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                  </span>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">{milestone.year}</p>
                  <h3 className="mt-1 font-display text-xl text-forest">{milestone.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-muted-foreground">{milestone.body}</p>
                </div>
              ))}
            </div>

            <div className="mt-9 flex gap-4 rounded-2xl border border-border bg-surface p-5 shadow-soft">
              <Quote className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
              <p className="font-display text-lg leading-relaxed text-forest">
                “If it does not smell alive in the jar, it does not go on the shelf.”
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3 — What we stand for */}
      <section className="bg-surface py-14 sm:py-16 lg:py-20">
        <div className="container">
          <SectionHeading
            eyebrow="What we stand for"
            title="Four rules we do not bend."
            description="Simple promises that shape what reaches your kitchen."
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((value, index) => (
              <div
                key={value.title}
                className="group rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft transition-all duration-500 hover:-translate-y-1 hover:shadow-lift"
                style={{ animationDelay: `${index * 70}ms` }}
              >
                <div className="flex items-start justify-between">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                    <value.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-display text-2xl text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                </div>
                <h3 className="mt-5 font-display text-xl text-forest">{value.title}</h3>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">{value.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4 — Studio band */}
      <section className="container pb-14 lg:pb-20">
        <div className="relative overflow-hidden rounded-[32px] bg-forest px-6 py-10 text-white sm:px-10 lg:px-14 lg:py-14">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -right-24 -top-28 h-72 w-72 rounded-full bg-secondary/25 blur-3xl" />
            <div className="absolute -bottom-32 left-[-8%] h-80 w-80 rounded-full bg-primary/30 blur-3xl" />
          </div>
          <div className="relative grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-14">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Visit the studio</p>
              <h2 className="mt-3 font-display text-display-sm text-white">Come smell before you buy.</h2>
              <p className="mt-4 max-w-lg text-sm leading-7 text-white/70">
                Our Osu studio is open for pickup and tasting on weekdays. Order online and choose pickup at
                checkout, or come in and ask what is freshest this week. If you are ever unsure which jar to buy,
                ask us — the chat in the corner reaches a real person.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/contact"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-6 text-sm font-semibold text-forest transition hover:bg-accent"
                >
                  Contact us <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/shop"
                  className="inline-flex h-11 items-center rounded-full border border-border px-6 text-sm font-semibold text-white transition hover:border-accent hover:text-accent"
                >
                  Browse the collection
                </Link>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3">
              {studioFacts.map((fact) => (
                <div key={fact.label} className="rounded-2xl border border-border/10 bg-white/5 p-5">
                  <fact.icon className="h-5 w-5 text-accent" aria-hidden="true" />
                  <dt className="mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/55">
                    {fact.label}
                  </dt>
                  <dd className="mt-1 font-display text-2xl text-white">{fact.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* 5 — Keep exploring */}
      <section className="container pb-14 lg:pb-20">
        <SectionHeading
          eyebrow="Keep exploring"
          title="From the same kitchen"
          href="/best-sellers"
          linkLabel="Shop best sellers"
        />
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            {
              href: "/categories",
              title: "Browse by category",
              body: "Seven categories, from whole spices to gift sets.",
            },
            {
              href: "/policies/shipping",
              title: "Delivery & returns",
              body: "Timelines, charges and how to start a return.",
            },
            {
              href: "/contact",
              title: "Talk to us",
              body: "Questions about a blend, an allergen or an order.",
            },
          ].map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="group flex flex-col justify-between rounded-[1.5rem] border border-border bg-surface p-6 shadow-soft transition-all duration-500 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lift"
            >
              <div>
                <p className="font-display text-xl text-forest">{card.title}</p>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">{card.body}</p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-primary">
                Explore <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
