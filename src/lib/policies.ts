export interface PolicyPage {
  slug: string;
  title: string;
  description: string;
  updated: string;
  sections: Array<{ heading: string; body: string[] }>;
}

export const POLICIES: Record<string, PolicyPage> = {
  shipping: {
    slug: "shipping",
    title: "Shipping & delivery",
    description: "Delivery timelines, charges and coverage for Melo's Spices orders in Ghana and abroad.",
    updated: "2026-12-01",
    sections: [
      {
        heading: "Where we deliver",
        body: [
          "We deliver to every region in Ghana through our courier partners, and internationally by DHL express.",
          "Greater Accra: same-day courier for orders placed before 11:00, otherwise 1–3 business days.",
          "Ashanti: 2–4 business days. All other Ghana regions: 3–6 business days. International express: 5–10 business days, with duties payable on arrival.",
        ],
      },
      {
        heading: "Charges",
        body: [
          "Delivery is calculated at checkout based on your region and chosen method. Standard delivery within Greater Accra starts at GHS 25.",
          "Orders over GHS 500 qualify for free domestic standard delivery. Pickup from our Osu studio is always free.",
        ],
      },
      {
        heading: "Tracking",
        body: [
          "Once your order is packed, you can follow its status from your account under Orders. Tracking details appear when the parcel is handed to the courier.",
          "If a delivery attempt fails, the courier will contact you using the phone number on the order. Undelivered parcels are returned to us after three attempts.",
        ],
      },
    ],
  },
  returns: {
    slug: "returns",
    title: "Returns & refunds",
    description: "How to return an order, what qualifies, and how long refunds take.",
    updated: "2026-12-01",
    sections: [
      {
        heading: "Our promise",
        body: [
          "Spices are food products, so opened jars cannot be resold. If something arrives damaged, incorrect or below the quality you expect, contact us within 7 days of delivery and we will make it right.",
          "Unopened, sealed products in their original packaging can be returned within 7 days of delivery for a refund, minus the original delivery charge.",
        ],
      },
      {
        heading: "How to start a return",
        body: [
          "Email hello@melosspices.com with your order number and a photo of the issue, or open a support conversation from your account.",
          "Do not send products back before our team confirms the return address. We will arrange collection where possible.",
        ],
      },
      {
        heading: "Refund timing",
        body: [
          "Approved refunds are processed to the original payment method. Paystack refunds usually settle within 5–10 business days, depending on your bank or mobile money provider.",
          "Cash-on-delivery orders are refunded by bank transfer or mobile money after we verify the return.",
        ],
      },
    ],
  },
  privacy: {
    slug: "privacy",
    title: "Privacy policy",
    description: "What Melo's Spices collects, why we collect it, and the choices you have.",
    updated: "2026-12-01",
    sections: [
      {
        heading: "What we collect",
        body: [
          "Account details (name, email, phone), delivery addresses, order history, and payment references. We never store full card numbers; card data is handled by Paystack.",
          "We collect limited technical data such as IP address and device information for security, fraud prevention and basic analytics.",
        ],
      },
      {
        heading: "How we use it",
        body: [
          "To process orders, deliver parcels, provide support, prevent fraud, and — only with your consent — send marketing emails. You can unsubscribe at any time from the link in any email.",
          "We share only what is needed with payment, delivery and email providers. We do not sell personal data.",
        ],
      },
      {
        heading: "Your rights",
        body: [
          "You can request access to, correction of, or deletion of your personal data by emailing hello@melosspices.com. Some records are retained where required for tax and accounting.",
        ],
      },
    ],
  },
  terms: {
    slug: "terms",
    title: "Terms of service",
    description: "The terms that apply when you shop with Melo's Spices.",
    updated: "2026-12-01",
    sections: [
      {
        heading: "Orders and pricing",
        body: [
          "All prices are in Ghana cedis (GHS) and include applicable taxes unless stated. We reserve the right to correct pricing errors and to cancel an order where stock is unavailable.",
          "An order is accepted once payment is confirmed (or, for cash on delivery, once we confirm the order). Stock is reserved when the order is placed.",
        ],
      },
      {
        heading: "Accounts",
        body: [
          "You are responsible for keeping your login credentials secure and for activity on your account. Email verification is required before checkout.",
          "We may suspend accounts used for fraud, abuse or repeated chargebacks.",
        ],
      },
      {
        heading: "Product information",
        body: [
          "Spices are natural agricultural products, so colour and aroma can vary slightly between harvests. Product images are representative. Always check the ingredients on the pack for allergens.",
        ],
      },
    ],
  },
  allergens: {
    slug: "allergens",
    title: "Allergens & ingredients",
    description: "How we handle allergens and what to check before ordering.",
    updated: "2026-12-01",
    sections: [
      {
        heading: "Our kitchen",
        body: [
          "Our blends may contain or be packed in a facility that handles groundnut, tree nuts, sesame, gluten and mustard. If you have a severe allergy, contact us before ordering and we will advise on the specific product.",
          "Ingredient lists are shown on every product page. Recipes and blends can change; always read the pack on arrival.",
        ],
      },
    ],
  },
};

export function getPolicy(slug: string): PolicyPage | null {
  return POLICIES[slug] ?? null;
}

export function policyText(slug: string): string {
  const policy = getPolicy(slug);
  if (!policy) return "That policy page is not available.";
  return [policy.title, ...policy.sections.flatMap((section) => [section.heading, ...section.body])].join("\n\n");
}
