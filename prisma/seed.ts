/**
 * Development seed. Creates the permission matrix, sample catalogue, shipping
 * configuration and a small set of demo transactions so every dashboard metric
 * is backed by real database rows.
 *
 * Demo credentials are for LOCAL DEVELOPMENT ONLY. In production, set
 * SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD and run the seed once.
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "../src/prisma/contract";

const contractJson = JSON.parse(
  readFileSync(new URL("../src/prisma/contract.json", import.meta.url), "utf8"),
);
const contract = contractFromJson<Contract>(contractJson);
const db = postgres({ contract, url: process.env.DATABASE_URL! });
// Decimal columns take `string | number` on input; normalise so no float drift.
const D = (value: number | string) => String(value);
const isProduction = process.env.NODE_ENV === "production";

const PERMISSIONS: Record<string, string> = {
  "dashboard.view": "View the admin dashboard",
  "analytics.view": "View sales and customer analytics",
  "products.view": "View products and catalogue data",
  "products.manage": "Create, edit and archive products",
  "categories.manage": "Create, edit and archive categories",
  "orders.view": "View orders and customer order data",
  "orders.manage": "Update order status, notes and fulfilment",
  "orders.cancel": "Cancel orders with a recorded reason",
  "payments.view": "View payment attempts and status",
  "refunds.view": "View refund requests",
  "refunds.manage": "Approve, reject and process refunds",
  "inventory.view": "View stock levels and movements",
  "inventory.manage": "Adjust, restock and reconcile stock",
  "customers.view": "View customer accounts and order history",
  "promotions.manage": "Manage coupons and promotions",
  "reviews.moderate": "Approve or reject product reviews",
  "support.view": "View customer support conversations",
  "support.manage": "Reply to and resolve support conversations",
  "chatbot.manage": "View chatbot usage and escalate conversations",
  "notifications.view": "View the notification outbox",
  "reports.view": "View business reports",
  "reports.export": "Export reports as CSV or Excel",
  "staff.manage": "Manage staff accounts and roles",
  "settings.manage": "Manage store settings and configuration",
  "shipping.manage": "Manage shipping zones and methods",
  "audit.view": "View the immutable audit log",
};

const ROLE_DEFINITIONS = [
  { name: "SUPER_ADMIN", description: "Full platform access, including staff and settings." },
  { name: "ADMIN", description: "Full operational access to the store." },
  { name: "INVENTORY_MANAGER", description: "Catalogue, stock and inventory reporting." },
  { name: "ORDER_MANAGER", description: "Orders, payments, refunds and delivery." },
  { name: "CUSTOMER_SUPPORT", description: "Customer support, reviews and order lookup." },
  { name: "CUSTOMER", description: "Storefront customer account." },
] as const;

const ALL = Object.keys(PERMISSIONS);

const ROLE_PERMISSIONS: Record<string, string[]> = {
  SUPER_ADMIN: ALL,
  ADMIN: ALL,
  INVENTORY_MANAGER: [
    "dashboard.view",
    "products.view",
    "products.manage",
    "inventory.view",
    "inventory.manage",
    "reports.view",
    "reports.export",
    "analytics.view",
  ],
  ORDER_MANAGER: [
    "dashboard.view",
    "analytics.view",
    "orders.view",
    "orders.manage",
    "orders.cancel",
    "payments.view",
    "refunds.view",
    "refunds.manage",
    "inventory.view",
    "customers.view",
    "shipping.manage",
    "reports.view",
    "reports.export",
  ],
  CUSTOMER_SUPPORT: [
    "dashboard.view",
    "orders.view",
    "customers.view",
    "support.view",
    "support.manage",
    "chatbot.manage",
    "reviews.moderate",
    "refunds.view",
  ],
  CUSTOMER: [],
};

const CATEGORIES = [
  {
    name: "Whole Spices",
    slug: "whole-spices",
    description: "Intact seeds, bark, buds and pods with their essential oils preserved.",
    imageUrl: "/images/categories/whole-spices.webp",
    position: 1,
  },
  {
    name: "Ground Spices",
    slug: "ground-spices",
    description: "Stone-milled powders with vivid colour and a fresh, concentrated aroma.",
    imageUrl: "/images/categories/ground-spices.webp",
    position: 2,
  },
  {
    name: "Spice Blends",
    slug: "spice-blends",
    description: "Small-batch West African and world blends, toasted and milled in Accra.",
    imageUrl: "/images/categories/spice-blends.webp",
    position: 3,
  },
  {
    name: "Herbs & Seasonings",
    slug: "herbs-seasonings",
    description: "Dried leaves and aromatic seasonings for everyday cooking.",
    imageUrl: "/images/categories/herbs-seasonings.webp",
    position: 4,
  },
  {
    name: "Cooking Ingredients",
    slug: "cooking-ingredients",
    description: "Pantry essentials and tools that complete the spice kitchen.",
    imageUrl: "/images/categories/cooking-ingredients.webp",
    position: 5,
  },
  {
    name: "Specialty Spices",
    slug: "specialty-spices",
    description: "Rare, single-origin finds for curious cooks and serious kitchens.",
    imageUrl: "/images/categories/specialty-spices.webp",
    position: 6,
  },
  {
    name: "Gift Sets",
    slug: "gift-sets",
    description: "Considered gift collections in keepsake glass and recycled packaging.",
    imageUrl: "/images/categories/gift-sets.webp",
    position: 7,
  },
];

interface SeedVariant {
  name: string;
  suffix: string;
  price: number;
  compareAt?: number;
  grams?: number;
  quantity: number;
  lowStock?: number;
  batch?: string;
  expiresInMonths?: number;
}

interface SeedProduct {
  name: string;
  slug: string;
  category: string;
  sku: string;
  description: string;
  short: string;
  image: string;
  ingredients: string;
  origin: string;
  netWeight: string;
  featured?: boolean;
  bestSeller?: boolean;
  rating: number;
  ratingCount: number;
  sold: number;
  tags: string[];
  variants: SeedVariant[];
}

const PRODUCTS: SeedProduct[] = [
  {
    name: "Tellicherry Black Pepper",
    slug: "tellicherry-black-pepper",
    category: "whole-spices",
    sku: "MS-WS-PEPPER",
    description:
      "Hand-selected Tellicherry peppercorns from the Malabar coast, prized for their large berries and complex, fruity heat. Crack them fresh over eggs, grilled fish or a slow-braised stew — the aroma is immediate and unmistakable. Packed in small batches to protect the volatile oils that make great pepper taste alive.",
    short: "Large-berry Malabar peppercorns with a bright, fruity heat.",
    image: "/images/products/black-pepper.webp",
    ingredients: "100% whole black peppercorns (Piper nigrum).",
    origin: "India",
    netWeight: "Available in 100g, 250g and 500g",
    featured: true,
    bestSeller: true,
    rating: 4.9,
    ratingCount: 42,
    sold: 860,
    tags: ["pepper", "everyday", "grilling"],
    variants: [
      { name: "100g", suffix: "100", price: 42, compareAt: 48, grams: 100, quantity: 84, batch: "PEP-2601", expiresInMonths: 20 },
      { name: "250g", suffix: "250", price: 88, compareAt: 98, grams: 250, quantity: 37, batch: "PEP-2601", expiresInMonths: 20 },
      { name: "500g", suffix: "500", price: 155, grams: 500, quantity: 16, lowStock: 12, batch: "PEP-2512", expiresInMonths: 18 },
    ],
  },
  {
    name: "Ceylon Cinnamon Sticks",
    slug: "ceylon-cinnamon-sticks",
    category: "whole-spices",
    sku: "MS-WS-CINNAMON",
    description:
      "True Ceylon cinnamon, rolled into fragile quills from the inner bark of young Sri Lankan trees. Delicate, sweet and floral rather than harsh, it is the cinnamon to use in rice, tea, desserts and slow-cooked meats. Each bundle is hand-graded for aroma and snap.",
    short: "Delicate, sweet quills of true Ceylon cinnamon.",
    image: "/images/products/cinnamon.webp",
    ingredients: "100% Ceylon cinnamon bark (Cinnamomum verum).",
    origin: "Sri Lanka",
    netWeight: "Available in 100g and 250g",
    featured: true,
    bestSeller: true,
    rating: 4.8,
    ratingCount: 31,
    sold: 640,
    tags: ["cinnamon", "baking", "tea"],
    variants: [
      { name: "100g", suffix: "100", price: 48, grams: 100, quantity: 63, batch: "CIN-2602", expiresInMonths: 24 },
      { name: "250g", suffix: "250", price: 98, grams: 250, quantity: 21, lowStock: 10, batch: "CIN-2602", expiresInMonths: 24 },
    ],
  },
  {
    name: "Golden Turmeric Powder",
    slug: "golden-turmeric-powder",
    category: "ground-spices",
    sku: "MS-GS-TURMERIC",
    description:
      "Single-origin turmeric with a deep ochre colour and earthy, peppery finish. Milled from sun-dried rhizomes, it brings warmth and colour to stews, rice, scrambled eggs and golden milk. Our batch testing screens for lead chromate adulteration — nothing but turmeric goes in the jar.",
    short: "Deep-gold ground turmeric with a clean, earthy finish.",
    image: "/images/products/turmeric.webp",
    ingredients: "100% ground turmeric (Curcuma longa).",
    origin: "Ghana",
    netWeight: "Available in 100g and 250g",
    featured: true,
    rating: 4.7,
    ratingCount: 27,
    sold: 510,
    tags: ["turmeric", "wellness", "curry"],
    variants: [
      { name: "100g", suffix: "100", price: 35, grams: 100, quantity: 120, batch: "TUR-2603", expiresInMonths: 18 },
      { name: "250g", suffix: "250", price: 72, grams: 250, quantity: 54, batch: "TUR-2603", expiresInMonths: 18 },
    ],
  },
  {
    name: "Cumin Seeds",
    slug: "cumin-seeds",
    category: "whole-spices",
    sku: "MS-WS-CUMIN",
    description:
      "Warm, nutty cumin seeds with a high essential-oil content. Toast them whole in a dry pan until they release their aroma, then crush or add whole to rice, beans, grilled meats and stews. A foundational spice in both West African and South Asian cooking.",
    short: "Aromatic whole cumin seeds, toasted for warmth.",
    image: "/images/products/cumin.webp",
    ingredients: "100% whole cumin seeds (Cuminum cyminum).",
    origin: "India",
    netWeight: "Available in 100g and 250g",
    rating: 4.6,
    ratingCount: 18,
    sold: 320,
    tags: ["cumin", "everyday", "stew"],
    variants: [
      { name: "100g", suffix: "100", price: 32, grams: 100, quantity: 91, batch: "CUM-2601", expiresInMonths: 20 },
      { name: "250g", suffix: "250", price: 68, grams: 250, quantity: 44, batch: "CUM-2601", expiresInMonths: 20 },
    ],
  },
  {
    name: "Smoked Paprika",
    slug: "smoked-paprika",
    category: "ground-spices",
    sku: "MS-GS-PAPRIKA",
    description:
      "Sweet red peppers, slowly smoked over oak and finely milled into a fragrant crimson powder. It gives colour and a gentle campfire depth to chicken, roasted vegetables, eggs and beans without overwhelming heat. Add at the end of cooking to preserve the aroma.",
    short: "Oak-smoked sweet paprika with a rich, mellow depth.",
    image: "/images/products/paprika.webp",
    ingredients: "100% smoked sweet paprika (Capsicum annuum).",
    origin: "Spain",
    netWeight: "Available in 100g and 250g",
    rating: 4.7,
    ratingCount: 22,
    sold: 280,
    tags: ["paprika", "smoky", "roasting"],
    variants: [
      { name: "100g", suffix: "100", price: 38, grams: 100, quantity: 58, batch: "PAP-2602", expiresInMonths: 16 },
      { name: "250g", suffix: "250", price: 78, grams: 250, quantity: 12, lowStock: 10, batch: "PAP-2602", expiresInMonths: 16 },
    ],
  },
  {
    name: "Sun-Dried Ginger Powder",
    slug: "sun-dried-ginger-powder",
    category: "ground-spices",
    sku: "MS-GS-GINGER",
    description:
      "Pungent, lemony ginger milled from rhizomes dried in the Ghanaian sun. It dissolves smoothly into marinades, sauces, teas and baked goods, delivering a clean heat that lingers without grit. A pantry workhorse for both savoury and sweet cooking.",
    short: "Bright, pungent ground ginger with a clean finish.",
    image: "/images/products/ginger.webp",
    ingredients: "100% ground dried ginger (Zingiber officinale).",
    origin: "Ghana",
    netWeight: "Available in 100g and 250g",
    rating: 4.8,
    ratingCount: 16,
    sold: 240,
    tags: ["ginger", "baking", "tea"],
    variants: [
      { name: "100g", suffix: "100", price: 30, grams: 100, quantity: 76, batch: "GIN-2603", expiresInMonths: 18 },
      { name: "250g", suffix: "250", price: 62, grams: 250, quantity: 33, batch: "GIN-2603", expiresInMonths: 18 },
    ],
  },
  {
    name: "Zanzibar Cloves",
    slug: "zanzibar-cloves",
    category: "whole-spices",
    sku: "MS-WS-CLOVES",
    description:
      "Whole cloves from Zanzibar with plump buds and an intense, sweet-oily perfume. Use them to stud ham, perfume rice and braises, or steep in chai and mulled drinks. Their high eugenol content makes them exceptionally long-lasting in the jar.",
    short: "Plump Zanzibar cloves with a sweet, intense perfume.",
    image: "/images/products/cloves.webp",
    ingredients: "100% whole cloves (Syzygium aromaticum).",
    origin: "Tanzania",
    netWeight: "Available in 50g and 100g",
    featured: true,
    rating: 4.9,
    ratingCount: 19,
    sold: 360,
    tags: ["cloves", "chai", "braise"],
    variants: [
      { name: "50g", suffix: "050", price: 28, grams: 50, quantity: 48, batch: "CLO-2601", expiresInMonths: 24 },
      { name: "100g", suffix: "100", price: 52, grams: 100, quantity: 29, batch: "CLO-2601", expiresInMonths: 24 },
    ],
  },
  {
    name: "Green Cardamom Pods",
    slug: "green-cardamom-pods",
    category: "whole-spices",
    sku: "MS-WS-CARDAMOM",
    description:
      "Plump, pale-green cardamom pods with a cool, resinous sweetness. Crush a pod into coffee, rice pudding, chai or a chicken marinade and the whole room changes. We source small lots and pack them quickly, because cardamom loses its magic fast once exposed to air.",
    short: "Fragrant green pods with a cool, resinous sweetness.",
    image: "/images/products/cardamom.webp",
    ingredients: "100% green cardamom pods (Elettaria cardamomum).",
    origin: "Guatemala",
    netWeight: "Available in 100g and 250g",
    featured: true,
    rating: 4.9,
    ratingCount: 24,
    sold: 410,
    tags: ["cardamom", "chai", "dessert"],
    variants: [
      { name: "100g", suffix: "100", price: 75, grams: 100, quantity: 26, batch: "CAR-2602", expiresInMonths: 18 },
      { name: "250g", suffix: "250", price: 165, grams: 250, quantity: 4, lowStock: 8, batch: "CAR-2602", expiresInMonths: 18 },
    ],
  },
  {
    name: "Grenadian Nutmeg",
    slug: "grenadian-nutmeg",
    category: "whole-spices",
    sku: "MS-WS-NUTMEG",
    description:
      "Whole nutmegs from Grenada, dense with oil and sweet resin. Grate a little over béchamel, spinach, rum punch or a warming milk drink — pre-ground nutmeg cannot compare. Each nut is sound, aromatic and packed in a resealable pouch.",
    short: "Dense, oily whole nutmegs for grating fresh.",
    image: "/images/products/nutmeg.webp",
    ingredients: "100% whole nutmeg (Myristica fragrans).",
    origin: "Grenada",
    netWeight: "Available in 2-piece and 5-piece pouches",
    rating: 4.8,
    ratingCount: 12,
    sold: 180,
    tags: ["nutmeg", "baking", "drinks"],
    variants: [
      { name: "2 pieces", suffix: "2PC", price: 30, quantity: 42, batch: "NUT-2601", expiresInMonths: 30 },
      { name: "5 pieces", suffix: "5PC", price: 65, quantity: 0, lowStock: 6, batch: "NUT-2601", expiresInMonths: 30 },
    ],
  },
  {
    name: "Star Anise",
    slug: "star-anise",
    category: "specialty-spices",
    sku: "MS-SP-STARANISE",
    description:
      "Whole eight-point star anise with a glossy, mahogany shell and a sweet liquorice scent. Essential in pho, braised pork, chai masala and spiced poached fruit. A little goes a long way; one star can perfume an entire pot.",
    short: "Glossy whole stars with a sweet liquorice aroma.",
    image: "/images/products/star-anise.webp",
    ingredients: "100% whole star anise (Illicium verum).",
    origin: "Vietnam",
    netWeight: "Available in 50g and 100g",
    rating: 4.7,
    ratingCount: 9,
    sold: 150,
    tags: ["star-anise", "braise", "specialty"],
    variants: [
      { name: "50g", suffix: "050", price: 35, grams: 50, quantity: 38, batch: "STA-2601", expiresInMonths: 24 },
      { name: "100g", suffix: "100", price: 62, grams: 100, quantity: 19, batch: "STA-2601", expiresInMonths: 24 },
    ],
  },
  {
    name: "Dried Bay Leaves",
    slug: "dried-bay-leaves",
    category: "herbs-seasonings",
    sku: "MS-HB-BAY",
    description:
      "Whole, hand-picked bay leaves with a clean herbal fragrance. They add a quiet savoury backbone to beans, rice, soups and slow-cooked meat. Remove before serving. Stored whole and crushed only when needed for the brightest flavour.",
    short: "Whole aromatic bay leaves for beans, rice and braises.",
    image: "/images/products/bay-leaves.webp",
    ingredients: "100% dried bay leaves (Laurus nobilis).",
    origin: "Turkey",
    netWeight: "Available in 30g and 100g",
    rating: 4.6,
    ratingCount: 11,
    sold: 210,
    tags: ["bay", "herbs", "stew"],
    variants: [
      { name: "30g", suffix: "030", price: 25, grams: 30, quantity: 62, batch: "BAY-2602", expiresInMonths: 24 },
      { name: "100g", suffix: "100", price: 58, grams: 100, quantity: 24, batch: "BAY-2602", expiresInMonths: 24 },
    ],
  },
  {
    name: "Jollof Rice Spice",
    slug: "jollof-rice-spice",
    category: "spice-blends",
    sku: "MS-BL-JOLLOF",
    description:
      "Our house jollof blend: toasted cumin, coriander, smoked paprika, ginger, garlic, bay and a measured kick of chilli. Built for the long simmer that gives Ghanaian jollof its deep red colour and layered smoke. Use one heaped tablespoon per two cups of rice, adjust for the pot, and taste as you go.",
    short: "A deep, smoky West African blend built for jollof rice.",
    image: "/images/products/jollof-blend.webp",
    ingredients: "Smoked paprika, cumin, coriander, ginger, garlic, bay leaf, chilli, black pepper. No salt added.",
    origin: "Blended in Ghana",
    netWeight: "Available in 100g, 250g and 500g",
    featured: true,
    bestSeller: true,
    rating: 4.9,
    ratingCount: 58,
    sold: 1240,
    tags: ["jollof", "ghana", "rice"],
    variants: [
      { name: "100g", suffix: "100", price: 30, grams: 100, quantity: 140, batch: "JOL-2604", expiresInMonths: 12 },
      { name: "250g", suffix: "250", price: 65, grams: 250, quantity: 68, batch: "JOL-2604", expiresInMonths: 12 },
      { name: "500g", suffix: "500", price: 115, grams: 500, quantity: 22, batch: "JOL-2604", expiresInMonths: 12 },
    ],
  },
  {
    name: "Suya Spice",
    slug: "suya-spice",
    category: "spice-blends",
    sku: "MS-BL-SUYA",
    description:
      "A fiery northern-style yaji blend: groundnut, ginger, garlic, onion, paprika, chilli and our toasted spice base. Dust over grilled beef, chicken or mushrooms, or stir into oil for a quick marinade. Salty, nutty and hot in the right proportions — taste before you add more.",
    short: "Smoky, nutty, chilli-forward yaji for grilling.",
    image: "/images/products/suya-blend.webp",
    ingredients: "Roasted groundnut, paprika, chilli, ginger, garlic, onion, cumin, coriander, salt.",
    origin: "Blended in Ghana",
    netWeight: "Available in 100g and 250g",
    bestSeller: true,
    rating: 4.8,
    ratingCount: 35,
    sold: 780,
    tags: ["suya", "grilling", "chilli"],
    variants: [
      { name: "100g", suffix: "100", price: 35, grams: 100, quantity: 95, batch: "SUY-2603", expiresInMonths: 9 },
      { name: "250g", suffix: "250", price: 75, grams: 250, quantity: 41, batch: "SUY-2603", expiresInMonths: 9 },
    ],
  },
  {
    name: "Melo's Signature Spice Set",
    slug: "melos-signature-spice-set",
    category: "gift-sets",
    sku: "MS-GF-SIGNATURE",
    description:
      "A considered introduction to the Melo's pantry: four apothecary jars of Tellicherry pepper, Ceylon cinnamon, jollof spice and smoked paprika, nested in a recycled kraft gift box with recipe cards. A generous housewarming, wedding or thank-you gift that will actually be used.",
    short: "Four signature spices in a keepsake gift box.",
    image: "/images/products/gift-set.webp",
    ingredients: "Contains black pepper, Ceylon cinnamon, jollof spice blend and smoked paprika.",
    origin: "Assembled in Ghana",
    netWeight: "4 × 100g jars",
    featured: true,
    rating: 5,
    ratingCount: 14,
    sold: 210,
    tags: ["gift", "set", "signature"],
    variants: [
      { name: "One gift box", suffix: "BOX", price: 260, compareAt: 310, quantity: 18, lowStock: 8, batch: "GFT-2604", expiresInMonths: 12 },
    ],
  },
  {
    name: "Dried Thyme & Rosemary",
    slug: "dried-thyme-rosemary",
    category: "herbs-seasonings",
    sku: "MS-HB-THYME",
    description:
      "A generous kitchen blend of dried thyme and rosemary, rubbed from whole leaves rather than dust. It wakes up roast chicken, potatoes, mushrooms and tomato sauces. Add early for depth, or crush between your palms at the end for a brighter herbal top note.",
    short: "Rubbed thyme and rosemary for roasting and sauces.",
    image: "/images/products/dried-herbs.webp",
    ingredients: "Dried thyme, dried rosemary.",
    origin: "Blended in Ghana",
    netWeight: "Available in 50g and 150g",
    rating: 4.5,
    ratingCount: 8,
    sold: 160,
    tags: ["herbs", "roasting", "everyday"],
    variants: [
      { name: "50g", suffix: "050", price: 28, grams: 50, quantity: 55, batch: "THY-2602", expiresInMonths: 18 },
      { name: "150g", suffix: "150", price: 65, grams: 150, quantity: 27, batch: "THY-2602", expiresInMonths: 18 },
    ],
  },
  {
    name: "All-Purpose Seasoning",
    slug: "all-purpose-seasoning",
    category: "spice-blends",
    sku: "MS-BL-ALLPURPOSE",
    description:
      "A balanced everyday seasoning with onion, garlic, pepper, paprika, thyme and a whisper of chilli. It is the shortcut you reach for when a pot needs rounding out — on eggs, fish, chicken, vegetables or rice. Salt is kept low so you stay in control of the final seasoning.",
    short: "A low-salt everyday blend for eggs, fish and vegetables.",
    image: "/images/products/all-purpose.webp",
    ingredients: "Onion, garlic, black pepper, paprika, thyme, coriander, chilli, sea salt.",
    origin: "Blended in Ghana",
    netWeight: "Available in 100g and 250g",
    rating: 4.6,
    ratingCount: 21,
    sold: 390,
    tags: ["everyday", "seasoning", "family"],
    variants: [
      { name: "100g", suffix: "100", price: 30, grams: 100, quantity: 115, batch: "ALL-2603", expiresInMonths: 12 },
      { name: "250g", suffix: "250", price: 65, grams: 250, quantity: 49, batch: "ALL-2603", expiresInMonths: 12 },
    ],
  },
  {
    name: "Brass Peppercorn Grinder",
    slug: "brass-peppercorn-grinder",
    category: "cooking-ingredients",
    sku: "MS-CK-GRINDER",
    description:
      "A solid brass mill with an adjustable ceramic mechanism that cracks pepper rather than pulverising it. Heavy enough to stay steady, small enough for the table, and beautiful enough to leave out. Fill with our Tellicherry pepper for the full effect.",
    short: "Adjustable brass mill for freshly cracked pepper.",
    image: "/images/products/peppercorn-grinder.webp",
    ingredients: "Solid brass body, ceramic grinding mechanism.",
    origin: "Ghana",
    netWeight: "One grinder",
    rating: 4.7,
    ratingCount: 6,
    sold: 70,
    tags: ["tools", "pepper", "kitchen"],
    variants: [
      { name: "One grinder", suffix: "STD", price: 185, quantity: 14, lowStock: 5, batch: "GRD-2601" },
    ],
  },
  {
    name: "Berbere Blend",
    slug: "berbere-blend",
    category: "spice-blends",
    sku: "MS-BL-BERBERE",
    description:
      "A warmly spiced Ethiopian-style berbere with chilli, fenugreek, cardamom, coriander and ginger. It is deep rather than simply hot, and brilliant in lentil stews, roasted carrots, chicken and butter-heavy sauces. Start with a teaspoon and build.",
    short: "A deep, aromatic Ethiopian-style chilli blend.",
    image: "/images/products/berbere.webp",
    ingredients: "Chilli, paprika, fenugreek, cardamom, coriander, ginger, garlic, onion, cumin.",
    origin: "Blended in Ghana",
    netWeight: "Available in 100g and 250g",
    rating: 4.7,
    ratingCount: 10,
    sold: 190,
    tags: ["berbere", "ethiopian", "stew"],
    variants: [
      { name: "100g", suffix: "100", price: 40, grams: 100, quantity: 47, batch: "BER-2602", expiresInMonths: 12 },
      { name: "250g", suffix: "250", price: 85, grams: 250, quantity: 18, batch: "BER-2602", expiresInMonths: 12 },
    ],
  },
];

async function seedPermissions() {
  for (const [key, description] of Object.entries(PERMISSIONS)) {
    const existing = await db.orm.public.Permission.where({ key }).first();
    if (existing) {
      await db.orm.public.Permission.where({ id: existing.id }).update({ description });
    } else {
      await db.orm.public.Permission.create({ key, description });
    }
  }
  for (const role of ROLE_DEFINITIONS) {
    const existingRole = await db.orm.public.Role.where({ name: role.name }).first();
    const record = existingRole
      ? await db.orm.public.Role.where({ id: existingRole.id }).update({
          description: role.description,
        })
      : await db.orm.public.Role.create({
          name: role.name,
          description: role.description,
        });
    if (!record) throw new Error(`Could not seed role ${role.name}.`);
    const permissions = await db.orm.public.Permission.where((p) =>
      p.key.in(ROLE_PERMISSIONS[role.name] ?? []),
    )
      .select("id")
      .all();
    await db.orm.public.RolePermission.where({ roleId: record.id }).deleteAndCount();
    for (const permission of permissions) {
      await db.orm.public.RolePermission.create({
        roleId: record.id,
        permissionId: permission.id,
      });
    }
  }
}

async function roleId(name: string) {
  const role = await db.orm.public.Role.where((r) => r.name.eq(name as never)).first();
  if (!role) throw new Error(`Role ${name} was not seeded.`);
  return role.id;
}

async function seedUsers() {
  const demoPassword = await bcrypt.hash("Admin123!", 12);
  const customerPassword = await bcrypt.hash("Customer123!", 12);

  const adminEmail = isProduction ? process.env.SEED_ADMIN_EMAIL : "admin@melosspices.com";
  const adminPassword = isProduction ? process.env.SEED_ADMIN_PASSWORD : "Admin123!";
  if (isProduction && (!adminEmail || !adminPassword)) {
    throw new Error("Production seed requires SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD.");
  }

  const users = [
    { email: adminEmail!, name: "Ama Owusu", role: "SUPER_ADMIN", password: isProduction ? await bcrypt.hash(adminPassword!, 12) : demoPassword },
    { email: "orders@melosspices.com", name: "Kwame Asante", role: "ORDER_MANAGER", password: demoPassword },
    { email: "inventory@melosspices.com", name: "Efua Boateng", role: "INVENTORY_MANAGER", password: demoPassword },
    { email: "support@melosspices.com", name: "Adjoa Sarpong", role: "CUSTOMER_SUPPORT", password: demoPassword },
    { email: "customer@example.com", name: "Ama Mensah", role: "CUSTOMER", password: customerPassword },
    { email: "kojo@example.com", name: "Kojo Appiah", role: "CUSTOMER", password: customerPassword },
  ];

  const created: Record<string, string> = {};
  for (const user of users) {
    if (isProduction && user.role === "CUSTOMER") continue;
    const role = await roleId(user.role);
    const existing = await db.orm.public.User.where({ email: user.email }).first();
    const record = existing
      ? await db.orm.public.User.where({ email: user.email }).update({
          roleId: role,
          status: "ACTIVE",
          emailVerifiedAt: new Date(),
        })
      : await db.orm.public.User.create({
          email: user.email,
          name: user.name,
          passwordHash: user.password,
          roleId: role,
          status: "ACTIVE",
          emailVerifiedAt: new Date(),
          phone: user.role === "CUSTOMER" ? "+233 24 000 0000" : null,
          profile: (p) => p.create({ marketingOptIn: user.role === "CUSTOMER" }),
          wishlist: (w) => w.create({}),
        });
    if (!record) throw new Error(`Could not seed user ${user.email}.`);
    created[user.email] = record.id;
  }
  return created;
}

async function seedCatalogue() {
  const categories: Record<string, string> = {};
  for (const category of CATEGORIES) {
    const existingCategory = await db.orm.public.ProductCategory.where({
      slug: category.slug,
    }).first();
    const record = existingCategory
      ? await db.orm.public.ProductCategory.where({ id: existingCategory.id }).update({
          name: category.name,
          description: category.description,
          imageUrl: category.imageUrl,
          position: category.position,
          isActive: true,
        })
      : await db.orm.public.ProductCategory.create(category);
    if (!record) throw new Error(`Could not seed category ${category.slug}.`);
    categories[category.slug] = record.id;
  }

  for (const product of PRODUCTS) {
    const categoryId = categories[product.category];
    if (!categoryId) throw new Error(`Unknown category ${product.category}`);
    const defaultVariant = product.variants[0]!;
    const basePrice = D(defaultVariant.price);
    const compareAt = defaultVariant.compareAt ? D(defaultVariant.compareAt) : null;

    const commonFields = {
      name: product.name,
      description: product.description,
      shortDescription: product.short,
      categoryId,
      basePrice,
      compareAtPrice: compareAt,
      status: "ACTIVE" as const,
      isFeatured: product.featured ?? false,
      isBestSeller: product.bestSeller ?? false,
      ratingAverage: D(product.rating),
      ratingCount: product.ratingCount,
      soldCount: product.sold,
      seoTitle: `${product.name} | Melo's Spices`,
      seoDescription: product.short,
    };

    const existingProduct = await db.orm.public.Product.where({ slug: product.slug }).first();
    const record = existingProduct
      ? await db.orm.public.Product.where({ slug: product.slug }).update(commonFields)
      : await db.orm.public.Product.create({
          ...commonFields,
          slug: product.slug,
          sku: product.sku,
          brand: "Melo's Spices",
          ingredients: product.ingredients,
          countryOfOrigin: product.origin,
          netWeight: product.netWeight,
          images: (r) =>
            r.create([
              { url: product.image, alt: product.name, position: 0, isPrimary: true },
              { url: `/images/categories/${product.category}.webp`, alt: `${product.name} styling`, position: 1 },
            ]),
        });
    if (!record) throw new Error(`Could not seed product ${product.slug}.`);

    for (const tagName of product.tags) {
      const existingTag = await db.orm.public.ProductTag.where({ slug: tagName }).first();
      const tag = existingTag
        ? await db.orm.public.ProductTag.where({ id: existingTag.id }).update({
            name: tagName.replace(/-/g, " "),
          })
        : await db.orm.public.ProductTag.create({
            name: tagName.replace(/-/g, " "),
            slug: tagName,
          });
      if (!tag) throw new Error(`Could not seed tag ${tagName}.`);
      await db.orm.public.Product.whereUnique({ id: record.id }).update({
        tags: (r) => r.connect({ id: tag.id }),
      });
    }

    for (const [index, variant] of product.variants.entries()) {
      const sku = `${product.sku}-${variant.suffix}`;
      const expiresAt = variant.expiresInMonths
        ? new Date(Date.now() + variant.expiresInMonths * 30 * 24 * 60 * 60 * 1000)
        : null;
      const existing = await db.orm.public.ProductVariant.where({ sku }).first();
      const variantRecord = existing
        ? await db.orm.public.ProductVariant.where({ sku }).update({
            productId: record.id,
            name: variant.name,
            price: D(variant.price),
            compareAtPrice: variant.compareAt ? D(variant.compareAt) : null,
            weightGrams: variant.grams ?? null,
            isDefault: index === 0,
            isActive: true,
          })
        : await db.orm.public.ProductVariant.create({
            productId: record.id,
            name: variant.name,
            sku,
            price: D(variant.price),
            compareAtPrice: variant.compareAt ? D(variant.compareAt) : null,
            weightGrams: variant.grams ?? null,
            isDefault: index === 0,
            isActive: true,
          });
      if (!variantRecord) throw new Error(`Could not seed variant ${sku}.`);

      const existingInventory = await db.orm.public.Inventory.where({
        variantId: variantRecord.id,
      }).first();
      const inventory = existingInventory
        ? await db.orm.public.Inventory.where({ id: existingInventory.id }).update({
            lowStockThreshold: variant.lowStock ?? 10,
            batchNumber: variant.batch ?? null,
            expiresAt,
          })
        : await db.orm.public.Inventory.create({
            variantId: variantRecord.id,
            quantity: variant.quantity,
            reserved: 0,
            lowStockThreshold: variant.lowStock ?? 10,
            batchNumber: variant.batch ?? null,
            expiresAt,
          });
      if (!inventory) throw new Error(`Could not seed inventory for ${sku}.`);

      if (!existing) {
        await db.orm.public.InventoryTransaction.create({
          inventoryId: inventory.id,
          type: "RESTOCK",
          quantity: variant.quantity,
          note: `Opening stock — batch ${variant.batch ?? "n/a"}`,
          metadata: { source: "seed" },
        });
      }
    }
  }
  return categories;
}

async function seedShipping() {
  const accra = await db.orm.public.ShippingZone.upsert({
      conflictOn: { id: "zone-greater-accra" },
    update: { name: "Greater Accra", regions: ["Greater Accra"], isActive: true },
    create: {
      id: "zone-greater-accra",
      name: "Greater Accra",
      regions: ["Greater Accra"],
      countries: ["Ghana"],
      isActive: true,
    },
  });
  const ashanti = await db.orm.public.ShippingZone.upsert({
      conflictOn: { id: "zone-ashanti" },
    update: { name: "Ashanti", regions: ["Ashanti"], isActive: true },
    create: { id: "zone-ashanti", name: "Ashanti", regions: ["Ashanti"], countries: ["Ghana"], isActive: true },
  });
  const other = await db.orm.public.ShippingZone.upsert({
      conflictOn: { id: "zone-other-ghana" },
    update: { name: "Other Ghana regions", regions: ["*"], isActive: true },
    create: {
      id: "zone-other-ghana",
      name: "Other Ghana regions",
      regions: ["*"],
      countries: ["Ghana"],
      isActive: true,
    },
  });

  const methods = [
    {
      name: "Accra same-day courier",
      code: "ACCRA-SAMEDAY",
      description: "Order before 11:00 for same-day delivery within Accra.",
      zoneId: accra.id,
      price: 35,
      minDays: 0,
      maxDays: 1,
      isPickup: false,
    },
    {
      name: "Accra standard delivery",
      code: "ACCRA-STANDARD",
      description: "Reliable door-to-door delivery across Greater Accra.",
      zoneId: accra.id,
      price: 25,
      minDays: 1,
      maxDays: 3,
      isPickup: false,
    },
    {
      name: "Ashanti delivery",
      code: "ASHANTI-STANDARD",
      description: "Courier delivery to Kumasi and the Ashanti region.",
      zoneId: ashanti.id,
      price: 45,
      minDays: 2,
      maxDays: 4,
      isPickup: false,
    },
    {
      name: "Ghana regional delivery",
      code: "GHANA-REGIONAL",
      description: "Door-to-door delivery to all other Ghana regions.",
      zoneId: other.id,
      price: 60,
      minDays: 3,
      maxDays: 6,
      isPickup: false,
    },
    {
      name: "Pickup — Accra studio",
      code: "PICKUP-ACCRA",
      description: "Collect from our Osu studio, Monday to Saturday, 10:00–18:00.",
      zoneId: accra.id,
      price: 0,
      minDays: 0,
      maxDays: 1,
      isPickup: true,
    },
    {
      name: "International express",
      code: "INTERNATIONAL-EXPRESS",
      description: "DHL express; duties and taxes payable on arrival.",
      zoneId: other.id,
      price: 350,
      minDays: 5,
      maxDays: 10,
      isPickup: false,
    },
  ];

  for (const method of methods) {
    const existingMethod = await db.orm.public.ShippingMethod.where({
      code: method.code,
    }).first();
    if (existingMethod) {
      await db.orm.public.ShippingMethod.where({ id: existingMethod.id }).update({
        name: method.name,
        description: method.description,
        price: D(method.price),
        minDays: method.minDays,
        maxDays: method.maxDays,
        zoneId: method.zoneId,
        isPickup: method.isPickup,
        isActive: true,
      });
    } else {
      await db.orm.public.ShippingMethod.create({
        ...method,
        price: D(method.price),
        isActive: true,
      });
    }
  }

  await db.orm.public.TaxConfiguration.where({ name: "Ghana VAT (not registered)" }).deleteAndCount();
  await db.orm.public.TaxConfiguration.create({
    name: "Ghana VAT (not registered)",
    country: "Ghana",
    rate: D(0),
    isActive: true,
  });
}

async function seedStoreSettings() {
  await db.orm.public.StoreSettings.upsert({
      conflictOn: { id: "default" },
    update: {},
    create: {
      id: "default",
      storeName: "Melo's Spices",
      supportEmail: "hello@melosspices.com",
      supportPhone: "+233 20 000 0000",
      currency: "GHS",
      freeShippingThreshold: D(500),
      codEnabled: true,
      paystackEnabled: true,
      aiEnabled: true,
      announcement: "Free delivery on orders over GHS 500 · Freshly milled in Accra",
      address: "18 Oxford Street, Osu, Accra, Ghana",
      socialLinks: { instagram: "https://instagram.com", facebook: "https://facebook.com" },
    },
  });
}

async function seedPromotions() {
  const now = new Date();
  const welcomeCoupon = await db.orm.public.Coupon.where({ code: "WELCOME10" }).first();
  if (welcomeCoupon) {
    await db.orm.public.Coupon.where({ id: welcomeCoupon.id }).update({ isActive: true });
  } else {
    await db.orm.public.Coupon.create({
      code: "WELCOME10",
      description: "10% off your first order over GHS 100.",
      type: "PERCENTAGE",
      value: D(10),
      scope: "ORDER",
      minOrderAmount: D(100),
      maxDiscountAmount: D(50),
      startsAt: now,
      perUserLimit: 1,
      usageLimit: 500,
      isActive: true,
    });
  }
  const spiceCoupon = await db.orm.public.Coupon.where({ code: "SPICE50" }).first();
  if (spiceCoupon) {
    await db.orm.public.Coupon.where({ id: spiceCoupon.id }).update({ isActive: true });
  } else {
    await db.orm.public.Coupon.create({
      code: "SPICE50",
      description: "GHS 50 off orders over GHS 300.",
      type: "FIXED",
      value: D(50),
      scope: "ORDER",
      minOrderAmount: D(300),
      startsAt: now,
      perUserLimit: 2,
      usageLimit: 200,
      isActive: true,
    });
  }

  const jollofPromotion = await db.orm.public.Promotion.where({
    slug: "jollof-season",
  }).first();
  if (jollofPromotion) {
    await db.orm.public.Promotion.where({ id: jollofPromotion.id }).update({ isActive: true });
  } else {
    await db.orm.public.Promotion.create({
      name: "Jollof season",
      slug: "jollof-season",
      description: "Build the perfect pot with our house jollof blend and Tellicherry pepper.",
      type: "PERCENTAGE",
      value: D(10),
      scope: "ORDER",
      startsAt: now,
      isActive: true,
      bannerImage: "/images/products/jollof-blend.webp",
      bannerUrl: "/product/jollof-rice-spice",
      position: 1,
    });
  }
  const giftPromotion = await db.orm.public.Promotion.where({
    slug: "gift-of-warmth",
  }).first();
  if (giftPromotion) {
    await db.orm.public.Promotion.where({ id: giftPromotion.id }).update({ isActive: true });
  } else {
    await db.orm.public.Promotion.create({
      name: "The gift of warmth",
      slug: "gift-of-warmth",
      description: "Four signature spices, boxed and ready to give.",
      type: "FIXED",
      scope: "ORDER",
      startsAt: now,
      isActive: true,
      bannerImage: "/images/products/gift-set.webp",
      bannerUrl: "/product/melos-signature-spice-set",
      position: 2,
    });
  }
}

async function seedDemoOrders(users: Record<string, string>) {
  if (isProduction) return;
  const customerId = users["customer@example.com"];
  const secondCustomerId = users["kojo@example.com"];
  if (!customerId || !secondCustomerId) return;

  const cinnamon = await db.orm.public.Product.where({ slug: "ceylon-cinnamon-sticks" }).first();
  const jollof = await db.orm.public.Product.where({ slug: "jollof-rice-spice" }).first();
  const pepper = await db.orm.public.Product.where({ slug: "tellicherry-black-pepper" }).first();
  if (!cinnamon || !jollof || !pepper) throw new Error("Seed catalogue is missing demo products.");
  const cinnamonVariant = await db.orm.public.ProductVariant.where({
    productId: cinnamon.id,
    name: "250g",
  }).first();
  const jollofVariant = await db.orm.public.ProductVariant.where({
    productId: jollof.id,
    name: "250g",
  }).first();
  const pepperVariant = await db.orm.public.ProductVariant.where({
    productId: pepper.id,
    name: "100g",
  }).first();
  if (!cinnamonVariant || !jollofVariant || !pepperVariant) {
    throw new Error("Seed catalogue is missing demo variants.");
  }
  const shipping = await db.orm.public.ShippingMethod.where({ code: "ACCRA-STANDARD" }).first();
  if (!shipping) throw new Error("Seed shipping method is missing.");

  let delivered = await db.orm.public.Order.where({ orderNumber: "MLS-DEMO-0001" }).first();
  if (!delivered) {
    delivered = await db.orm.public.Order.create({
      orderNumber: "MLS-DEMO-0001",
      userId: customerId,
      status: "DELIVERED",
      paymentStatus: "SUCCEEDED",
      subtotal: D(163),
      discountTotal: D(16.3),
      shippingTotal: D(25),
      taxTotal: D(0),
      grandTotal: D(171.7),
      couponCode: "WELCOME10",
      shippingMethodId: shipping.id,
      customerEmail: "customer@example.com",
      customerName: "Ama Mensah",
      customerPhone: "+233 24 000 0000",
      paidAt: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000),
      deliveredAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
      createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
      items: (r) => r.create([
          {
            productId: cinnamon.id,
            variantId: cinnamonVariant.id,
            productName: cinnamon.name,
            variantName: cinnamonVariant.name,
            sku: cinnamonVariant.sku,
            unitPrice: D(98),
            quantity: 1,
            lineTotal: D(98),
            imageUrl: "/images/products/cinnamon.webp",
          },
          {
            productId: jollof.id,
            variantId: jollofVariant.id,
            productName: jollof.name,
            variantName: jollofVariant.name,
            sku: jollofVariant.sku,
            unitPrice: D(65),
            quantity: 1,
            lineTotal: D(65),
            imageUrl: "/images/products/jollof-blend.webp",
          },
        ]),
      deliveryAddress: (r) => r.create({
          fullName: "Ama Mensah",
          phone: "+233 24 000 0000",
          line1: "12 Labone Crescent",
          city: "Accra",
          region: "Greater Accra",
          digitalAddress: "GA-123-4567",
          landmark: "Near Labone Secondary School",
        }),
      statusHistory: (r) => r.create([
          { toStatus: "PENDING_PAYMENT", note: "Order created", createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000) },
          { fromStatus: "PENDING_PAYMENT", toStatus: "PAID", note: "Payment verified by Paystack", createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000 + 120000) },
          { fromStatus: "PAID", toStatus: "CONFIRMED", note: "Confirmed by operations", createdAt: new Date(Date.now() - 19 * 24 * 60 * 60 * 1000) },
          { fromStatus: "CONFIRMED", toStatus: "PROCESSING", createdAt: new Date(Date.now() - 19 * 24 * 60 * 60 * 1000 + 3600000) },
          { fromStatus: "PROCESSING", toStatus: "PACKED", createdAt: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000) },
          { fromStatus: "PACKED", toStatus: "SHIPPED", createdAt: new Date(Date.now() - 17 * 24 * 60 * 60 * 1000) },
          { fromStatus: "SHIPPED", toStatus: "OUT_FOR_DELIVERY", createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000) },
          { fromStatus: "OUT_FOR_DELIVERY", toStatus: "DELIVERED", note: "Received by customer", createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000 + 7200000) },
        ]),
      payments: (r) => r.create({
          provider: "PAYSTACK",
          status: "SUCCEEDED",
          reference: "seed_paystack_delivered_0001",
          amount: D(171.7),
          currency: "GHS",
          channel: "card",
          paidAt: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000),
          rawPayload: { seed: true, status: "success" },
        }),
      shipment: (r) => r.create({
          trackingNumber: "MLS-TRK-0001",
          carrier: "Melo's Express",
          status: "DELIVERED",
          shippedAt: new Date(Date.now() - 17 * 24 * 60 * 60 * 1000),
          deliveredAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
        }),
    });
  }

  const existingSecondOrder = await db.orm.public.Order.where({
    orderNumber: "MLS-DEMO-0002",
  }).first();
  if (!existingSecondOrder) {
    await db.orm.public.Order.create({
      orderNumber: "MLS-DEMO-0002",
      userId: secondCustomerId,
      status: "PAID",
      paymentStatus: "SUCCEEDED",
      subtotal: D(88),
      discountTotal: D(0),
      shippingTotal: D(25),
      taxTotal: D(0),
      grandTotal: D(113),
      shippingMethodId: shipping.id,
      customerEmail: "kojo@example.com",
      customerName: "Kojo Appiah",
      customerPhone: "+233 55 111 2222",
      paidAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      items: (r) => r.create([
          {
            productId: pepper.id,
            variantId: pepperVariant.id,
            productName: pepper.name,
            variantName: pepperVariant.name,
            sku: pepperVariant.sku,
            unitPrice: D(42),
            quantity: 1,
            lineTotal: D(42),
            imageUrl: "/images/products/black-pepper.webp",
          },
          {
            productId: jollof.id,
            variantId: jollofVariant.id,
            productName: jollof.name,
            variantName: jollofVariant.name,
            sku: jollofVariant.sku,
            unitPrice: D(65),
            quantity: 1,
            lineTotal: D(65),
            imageUrl: "/images/products/jollof-blend.webp",
          },
        ]),
      deliveryAddress: (r) => r.create({
          fullName: "Kojo Appiah",
          phone: "+233 55 111 2222",
          line1: "7 Ahodwo Road",
          city: "Kumasi",
          region: "Ashanti",
          digitalAddress: "AK-222-3333",
        }),
      statusHistory: (r) => r.create([
          { toStatus: "PENDING_PAYMENT", note: "Order created" },
          { fromStatus: "PENDING_PAYMENT", toStatus: "PAID", note: "Payment verified by Paystack" },
        ]),
      payments: (r) => r.create({
          provider: "PAYSTACK",
          status: "SUCCEEDED",
          reference: "seed_paystack_paid_0002",
          amount: D(113),
          currency: "GHS",
          channel: "mobile_money",
          paidAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          rawPayload: { seed: true, status: "success" },
        }),
    });
  }

  // Verified-purchase review tied to a delivered order item.
  const cinnamonItem = await db.orm.public.OrderItem.where({
    orderId: delivered.id,
    productId: cinnamon.id,
  }).first();
  if (cinnamonItem) {
    const existingReview = await db.orm.public.ProductReview.where({
      orderItemId: cinnamonItem.id,
    }).first();
    if (!existingReview) {
      await db.orm.public.ProductReview.create({
        productId: cinnamon.id,
        userId: customerId,
        orderItemId: cinnamonItem.id,
        rating: 5,
        title: "The real thing",
        body: "Fragrant, delicate and nothing like the cassia I used to buy. The quills arrived intact and the jar smells wonderful every time I open it. I use it in tea and rice.",
        status: "APPROVED",
        isVerifiedPurchase: true,
      });
    }
  }

  const support = await db.orm.public.SupportConversation.where({
    customerEmail: "customer@example.com",
  })
    .where((s) => s.subject.ilike("%Delivery%"))
    .first();
  if (!support) {
    await db.orm.public.SupportConversation.create({
      userId: customerId,
      customerEmail: "customer@example.com",
      subject: "Delivery window for my order",
      status: "OPEN",
      priority: "NORMAL",
      lastMessageAt: new Date(),
      messages: (r) =>
        r.create([
          {
            author: "CUSTOMER",
            senderId: customerId,
            body: "Good afternoon — could you confirm whether my order can arrive before Friday? I am travelling on Saturday.",
          },
        ]),
    });
  }

  const chatbot = await db.orm.public.ChatbotConversation.where({ userId: customerId }).first();
  if (!chatbot) {
    await db.orm.public.ChatbotConversation.create({
      userId: customerId,
      title: "Spice for jollof rice",
      messages: (r) =>
        r.create([
          { role: "USER", content: "Which spice is best for jollof rice?" },
          {
            role: "ASSISTANT",
            content:
              "Our Jollof Rice Spice is blended for exactly that: smoked paprika, cumin, coriander, ginger, bay and chilli. For extra depth, add a pinch of Tellicherry black pepper at the end. You can see both in the Spice Blends category.",
          },
        ]),
    });
  }

  await db.orm.public.AuditLog.create({
    action: "seed.demo_data",
    entityType: "System",
    metadata: { note: "Development seed executed" },
  }).catch(() => undefined);
}

async function seedNewsletter() {
  if (isProduction) return;
  const existing = await db.orm.public.NewsletterSubscriber.where({
    email: "newsletter@example.com",
  }).first();
  if (existing) {
    await db.orm.public.NewsletterSubscriber.where({ id: existing.id }).update({
      isActive: true,
    });
  } else {
    await db.orm.public.NewsletterSubscriber.create({
      email: "newsletter@example.com",
    });
  }
}

async function main() {
  console.log("Seeding Melo's Spices…");
  await seedPermissions();
  const users = await seedUsers();
  await seedCatalogue();
  await seedShipping();
  await seedStoreSettings();
  await seedPromotions();
  await seedDemoOrders(users);
  await seedNewsletter();
  console.log("Seed complete.");
  if (!isProduction) {
    console.log("\nDemo accounts (development only):");
    console.log("  Super Admin: admin@melosspices.com / Admin123!");
    console.log("  Order Mgr:   orders@melosspices.com / Admin123!");
    console.log("  Inventory:   inventory@melosspices.com / Admin123!");
    console.log("  Support:     support@melosspices.com / Admin123!");
    console.log("  Customer:    customer@example.com / Customer123!");
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await db.close();
  });
