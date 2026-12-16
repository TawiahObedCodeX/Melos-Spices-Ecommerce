import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";

export const metadata: Metadata = {
  title: "FAQ",
  description:
    "Answers to common questions about Melo's Spices delivery, returns, allergens, storage, payment and wholesale.",
  alternates: { canonical: "/faq" },
};

const groups = [
  {
    title: "Ordering & payment",
    items: [
      {
        q: "What payment methods do you accept?",
        a: "Online payments are processed by Paystack — card, mobile money and bank transfer. Cash on delivery is available in selected areas when enabled at checkout. Every online payment is verified on our server before an order is marked paid.",
      },
      {
        q: "Do I need an account to order?",
        a: "You can build a cart as a guest, but you need an account with a verified email to check out so we can send receipts and delivery updates. Your guest cart merges into your account when you sign in.",
      },
      {
        q: "Can I change or cancel an order?",
        a: "You can cancel online while an order is still pending, paid, confirmed or processing. Once it is packed, contact support and we will do what we can. Cancellation releases reserved stock immediately; paid orders are logged for refund.",
      },
      {
        q: "Do you offer wholesale or restaurant pricing?",
        a: "Yes. Email hello@melosspices.com with your business name, expected volumes and the products you need, and we will send a trade sheet.",
      },
    ],
  },
  {
    title: "Delivery",
    items: [
      {
        q: "Where do you deliver?",
        a: "Every region in Ghana, plus international express. Delivery charges and timelines are calculated at checkout by region and method.",
      },
      {
        q: "How long does delivery take?",
        a: "Greater Accra is usually same-day for orders placed before 11:00, otherwise 1–3 business days. Ashanti is 2–4 business days; other regions 3–6. International express is 5–10 business days plus customs.",
      },
      {
        q: "Is delivery free?",
        a: "Domestic standard delivery is free on orders over GHS 500. Pickup from our Osu studio is always free.",
      },
      {
        q: "Can I track my parcel?",
        a: "Yes. Your order page shows the fulfilment timeline and, once dispatched, the courier and tracking number if one is available.",
      },
    ],
  },
  {
    title: "Products & storage",
    items: [
      {
        q: "How should I store whole and ground spices?",
        a: "Keep jars sealed, away from sunlight and stove heat. Whole spices hold their aroma for 18–24 months; ground spices are best within 6–12 months of opening. Buy whole where you can and grind fresh.",
      },
      {
        q: "Are your spices suitable for allergies?",
        a: "Our kitchen handles groundnut, tree nuts, sesame, gluten and mustard, so we cannot guarantee an allergen-free environment. Every product page lists ingredients. If you have a severe allergy, contact us before ordering.",
      },
      {
        q: "Why does colour vary between batches?",
        a: "Spices are agricultural products. Harvest, drying and milling affect colour and aroma slightly from lot to lot. That variation is normal and is not a defect.",
      },
      {
        q: "Are the blends very hot or very salty?",
        a: "Heat and salt levels are listed in each blend description. Suya and berbere carry real chilli heat; jollof and signature blends are balanced. None of our blends rely on salt for flavour.",
      },
    ],
  },
  {
    title: "Returns & support",
    items: [
      {
        q: "What if something arrives damaged or wrong?",
        a: "Contact us within 7 days of delivery with your order number and a photo. We will replace or refund it. Opened food products cannot be resold, so we handle these case by case.",
      },
      {
        q: "How long do refunds take?",
        a: "Approved Paystack refunds usually settle within 5–10 business days depending on your bank or mobile money provider. Cash-on-delivery refunds are sent by bank transfer or mobile money after verification.",
      },
      {
        q: "How do I reach a person?",
        a: "Use the support centre in your account, email hello@melosspices.com, or call during business hours. The chat assistant can hand you to a human when it cannot resolve something.",
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <div className="container py-8 lg:py-12">
      <Breadcrumbs items={[{ label: "FAQ" }]} />
      <div className="mt-5 max-w-2xl border-b border-border pb-7">
        <p className="eyebrow">Straight answers</p>
        <h1 className="mt-2 font-display text-[34px] leading-tight text-forest sm:text-[44px]">
          Frequently asked questions
        </h1>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">
          If your question is not here,{" "}
          <Link href="/contact" className="text-primary underline underline-offset-2">
            send us a message
          </Link>{" "}
          or open a support thread from your account.
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[220px_1fr] lg:gap-12">
        <nav aria-label="FAQ sections" className="lg:sticky lg:top-28 lg:self-start">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Sections</p>
          <ul className="mt-3 space-y-1.5">
            {groups.map((group) => (
              <li key={group.title}>
                <a
                  href={`#${group.title.toLowerCase().replace(/[^a-z]+/g, "-")}`}
                  className="block rounded-lg px-3 py-2 text-[13px] text-forest hover:bg-surface hover:text-primary"
                >
                  {group.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-8">
          {groups.map((group) => (
            <section
              key={group.title}
              id={group.title.toLowerCase().replace(/[^a-z]+/g, "-")}
              className="scroll-mt-24"
            >
              <h2 className="font-display text-2xl text-forest">{group.title}</h2>
              <div className="mt-3 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
                {group.items.map((item) => (
                  <details key={item.q} className="group px-5 py-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-medium text-forest marker:content-none">
                      {item.q}
                      <span className="text-muted-foreground transition-transform group-open:rotate-45" aria-hidden="true">
                        +
                      </span>
                    </summary>
                    <p className="mt-2.5 text-[13px] leading-7 text-muted-foreground">{item.a}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
