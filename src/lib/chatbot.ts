import "server-only";
import { or } from "@prisma/orm-postgres/orm-client";
import { db } from "@/lib/db";
import { getStoreSettings } from "@/lib/store-settings";
import { env, aiConfigured } from "@/lib/env";
import { formatMoney } from "@/lib/utils";
import { GHANA_REGIONS, ORDER_STATUS_LABELS } from "@/lib/constants";
import { getShippingOptions } from "@/lib/pricing";
import { policyText } from "@/lib/policies";
import { logger } from "@/lib/logger";
import type { SessionUser } from "@/lib/auth/session";

export interface ChatbotContext {
  user: SessionUser | null;
  visitorId: string | null;
}

interface ToolResult {
  ok: boolean;
  data?: unknown;
  error?: string;
}

const TOOLS = [
  {
    type: "function",
    function: {
      name: "search_products",
      description:
        "Search the live product catalogue by keyword, category or maximum price. Use this whenever the customer asks for a spice, blend, gift or recommendation. Never invent products.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Keyword such as 'jollof', 'cinnamon' or 'gift'." },
          category: {
            type: "string",
            description:
              "Optional category slug: whole-spices, ground-spices, spice-blends, herbs-seasonings, cooking-ingredients, specialty-spices, gift-sets.",
          },
          maxPrice: { type: "number", description: "Optional maximum price in GHS." },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_product",
      description: "Get exact price, variants, stock and details for one product by its slug.",
      parameters: {
        type: "object",
        properties: { slug: { type: "string" } },
        required: ["slug"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_categories",
      description: "List the live storefront categories with product counts.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "get_order_status",
      description:
        "Look up the status of the signed-in customer's own order by order number (for example MLS-261203-ABCDE). Only works for the authenticated owner.",
      parameters: {
        type: "object",
        properties: { orderNumber: { type: "string" } },
        required: ["orderNumber"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_shipping_rates",
      description: "Get live delivery methods and prices for a Ghana region.",
      parameters: {
        type: "object",
        properties: {
          region: { type: "string", enum: [...GHANA_REGIONS] },
        },
        required: ["region"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_store_info",
      description: "Get the store's policies and contact information. Topics: shipping, returns, privacy, terms, allergens, contact.",
      parameters: {
        type: "object",
        properties: {
          topic: { type: "string", enum: ["shipping", "returns", "privacy", "terms", "allergens", "contact"] },
        },
        required: ["topic"],
      },
    },
  },
] as const;

const TOOL_NAMES = new Set<string>(TOOLS.map((tool) => tool.function.name));

function money(value: unknown): string {
  const amount = Number(value);
  return formatMoney(Number.isFinite(amount) ? amount : 0);
}

async function searchProducts(args: { query?: string; category?: string; maxPrice?: number }) {
  const query = (args.query ?? "").trim();
  let base = db.orm.public.Product.where({ status: "ACTIVE", deletedAt: null });
  if (args.category) {
    base = base.where((p) => p.category.some({ slug: args.category! }));
  }
  if (query) {
    const pattern = `%${query}%`;
    base = base.where((p) =>
      or(
        p.name.ilike(pattern),
        p.shortDescription.ilike(pattern),
        p.description.ilike(pattern),
        p.tags.some((t) => t.name.ilike(pattern)),
        p.category.some((c) => c.name.ilike(pattern)),
      ),
    );
  }
  const products = await base
    .include("variants", (v) =>
      v.where({ isActive: true }).orderBy((x) => x.price.asc()).include("inventory"),
    )
    .include("category", (c) => c.select("name", "slug"))
    .orderBy([(p) => p.soldCount.desc(), (p) => p.ratingAverage.desc()])
    .limit(20)
    .all();

  const filtered = products.filter((product) => {
    if (!args.maxPrice) return true;
    const cheapest = product.variants[0];
    return cheapest ? Number(cheapest.price) <= args.maxPrice : false;
  });

  return filtered.slice(0, 5).map((product) => {
    const cheapest = product.variants[0];
    const inStock = product.variants.some(
      (variant) => (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0) > 0,
    );
    return {
      name: product.name,
      slug: product.slug,
      url: `/product/${product.slug}`,
      category: product.category?.name ?? "",
      summary: product.shortDescription,
      fromPrice: cheapest ? money(cheapest.price) : money(product.basePrice),
      options: product.variants.map((variant) => `${variant.name} — ${money(variant.price)}`),
      inStock,
    };
  });
}

async function getProduct(slug: string) {
  const product = await db.orm.public.Product.where({ slug })
    .include("variants", (v) =>
      v.where({ isActive: true }).orderBy((x) => x.price.asc()).include("inventory"),
    )
    .include("category", (c) => c.select("name"))
    .include("tags", (t) => t.select("name"))
    .first();
  if (!product || product.status !== "ACTIVE" || product.deletedAt) return null;

  return {
    name: product.name,
    slug: product.slug,
    url: `/product/${product.slug}`,
    category: product.category?.name ?? "",
    description: product.shortDescription ?? product.description.slice(0, 300),
    ingredients: product.ingredients,
    origin: product.countryOfOrigin,
    rating: Number(product.ratingAverage),
    reviewCount: product.ratingCount,
    tags: product.tags.map((tag) => tag.name),
    options: product.variants.map((variant) => ({
      name: variant.name,
      price: money(variant.price),
      inStock: (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0) > 0,
      stock: Math.max(0, (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0)),
    })),
  };
}

async function getOrderStatus(orderNumber: string, user: SessionUser | null) {
  if (!user) {
    return {
      requiresSignIn: true,
      message: "Order lookups need a signed-in account. Please sign in and ask again.",
    };
  }
  const order = await db.orm.public.Order.where({ userId: user.id })
    .where((o) => o.orderNumber.ilike(orderNumber.trim()))
    .include("items", (i) => i.select("productName", "variantName", "quantity"))
    .include("shipment")
    .include("shippingMethod")
    .include("statusHistory", (h) => h.orderBy((x) => x.createdAt.desc()).limit(1))
    .first();
  if (!order) {
    return {
      found: false,
      message: "No order with that number is attached to your account. Check the number or contact support.",
    };
  }

  const estimated =
    order.shipment?.shippedAt || order.deliveredAt
      ? null
      : order.shippingMethod
        ? new Date(
            order.createdAt.getTime() +
              (order.shippingMethod.maxDays + 1) * 24 * 60 * 60 * 1000,
          ).toISOString().slice(0, 10)
        : null;

  return {
    found: true,
    orderNumber: order.orderNumber,
    status: order.status,
    statusLabel: ORDER_STATUS_LABELS[order.status] ?? order.status,
    paymentStatus: order.paymentStatus,
    total: money(order.grandTotal),
    items: order.items.map((item) => `${item.quantity} × ${item.productName} (${item.variantName})`),
    deliveryMethod: order.shippingMethod?.name ?? null,
    trackingNumber: order.shipment?.trackingNumber ?? null,
    estimatedDeliveryBy: estimated,
    lastUpdate: order.statusHistory[0]
      ? {
          note: order.statusHistory[0].note,
          at: order.statusHistory[0].createdAt.toISOString(),
        }
      : null,
  };
}

async function getCategories() {
  const categories = await db.orm.public.ProductCategory.where({ isActive: true, deletedAt: null })
    .orderBy((c) => c.position.asc())
    .include("products", (p) => p.where({ status: "ACTIVE", deletedAt: null }).count())
    .all();
  return categories.map((category) => ({
    name: category.name,
    slug: category.slug,
    url: `/category/${category.slug}`,
    products: category.products,
  }));
}

async function getStoreInfo(topic: string) {
  const settings = await getStoreSettings();
  if (topic === "contact") {
    return {
      email: settings?.supportEmail ?? "hello@melosspices.com",
      phone: settings?.supportPhone ?? "+233 20 000 0000",
      address: settings?.address ?? "18 Oxford Street, Osu, Accra, Ghana",
      hours: "Monday to Saturday, 10:00–18:00 GMT",
      freeShippingThreshold: settings?.freeShippingThreshold ? money(settings.freeShippingThreshold) : null,
    };
  }
  return { topic, content: policyText(topic) };
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ChatbotContext,
): Promise<ToolResult> {
  if (!TOOL_NAMES.has(name)) return { ok: false, error: "Unknown tool." };
  try {
    switch (name) {
      case "search_products":
        return {
          ok: true,
          data: await searchProducts({
            query: typeof args.query === "string" ? args.query : undefined,
            category: typeof args.category === "string" ? args.category : undefined,
            maxPrice: typeof args.maxPrice === "number" ? args.maxPrice : undefined,
          }),
        };
      case "get_product": {
        if (typeof args.slug !== "string") return { ok: false, error: "A product slug is required." };
        const product = await getProduct(args.slug);
        return product ? { ok: true, data: product } : { ok: false, error: "Product not found." };
      }
      case "get_categories":
        return { ok: true, data: await getCategories() };
      case "get_order_status":
        if (typeof args.orderNumber !== "string") return { ok: false, error: "An order number is required." };
        return { ok: true, data: await getOrderStatus(args.orderNumber, ctx.user) };
      case "get_shipping_rates": {
        if (typeof args.region !== "string" || !GHANA_REGIONS.includes(args.region as never)) {
          return { ok: false, error: "Choose a Ghana region." };
        }
        return { ok: true, data: await getShippingOptions(args.region) };
      }
      case "get_store_info":
        return { ok: true, data: await getStoreInfo(typeof args.topic === "string" ? args.topic : "shipping") };
      default:
        return { ok: false, error: "Unknown tool." };
    }
  } catch (error) {
    logger.error("Chatbot tool failed", {
      tool: name,
      error: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, error: "The lookup failed. Please try again." };
  }
}

function systemPrompt(ctx: ChatbotContext) {
  return `You are Melo, the shop assistant for Melo's Spices, a premium spice shop in Accra, Ghana.
Today is ${new Date().toISOString().slice(0, 10)}. Currency is Ghana cedis (GHS).

Rules:
- Only state product names, prices, stock, shipping costs, policies and order facts that come from a tool result. Never invent them.
- Use search_products for any recommendation or product question. Use get_product when the customer names a specific product. Use get_order_status for order questions — if not signed in, ask them to sign in. Use get_shipping_rates for delivery costs. Use get_store_info for policies and contact details.
- The customer is ${ctx.user ? `signed in as ${ctx.user.name}` : "a guest (not signed in)"}. Never reveal another customer's data.
- Be warm, concise and practical. Prefer 2–5 short paragraphs or a compact list. Include product links as /product/slug.
- If you cannot answer from tools, say so and point to hello@melosspices.com or the contact page. Do not guess.
- Never promise refunds, discounts or delivery dates that are not supported by tool data.`;
}

interface OpenAiMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: Array<{ id: string; type: "function"; function: { name: string; arguments: string } }>;
  tool_call_id?: string;
}

async function callOpenAi(messages: OpenAiMessage[]): Promise<OpenAiMessage | null> {
  const response = await fetch(`${env.OPENAI_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.OPENAI_MODEL,
      messages,
      tools: TOOLS,
      tool_choice: "auto",
      temperature: 0.3,
      max_tokens: 500,
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`OpenAI request failed (${response.status}): ${text.slice(0, 300)}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: OpenAiMessage }>;
  };
  return payload.choices?.[0]?.message ?? null;
}

function detectRegion(message: string): string | null {
  const lower = message.toLowerCase();
  return GHANA_REGIONS.find((region) => lower.includes(region.toLowerCase())) ?? null;
}

function cleanQuery(message: string): string {
  const stop = new Set([
    "what","which","where","when","how","can","you","recommend","me","a","an","the","for","to","do","i","need",
    "want","buy","best","good","some","your","is","are","of","and","with","please","have","any","spice","spices",
    "product","products","price","cost","much","does","use","using","cook","cooking",
  ]);
  return message
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 1 && !stop.has(word))
    .slice(0, 6)
    .join(" ");
}

/** Deterministic, database-grounded assistant used when OpenAI is unavailable. */
export async function fallbackReply(message: string, ctx: ChatbotContext): Promise<string> {
  const lower = message.toLowerCase();

  const orderMatch = message.match(/MLS-[A-Z0-9-]+/i);
  if (orderMatch) {
    const result = await getOrderStatus(orderMatch[0], ctx.user);
    const data = result as Record<string, unknown>;
    if ("requiresSignIn" in data) {
      return "I can check that order once you're signed in. Sign in at /login, then ask me again with the order number.";
    }
    if (data.found === false) {
      return "I couldn't find that order on your account. Please check the order number, or email hello@melosspices.com and our team will help.";
    }
    const lines = [
      `Order ${data.orderNumber}: ${data.statusLabel}`,
      `Total: ${data.total} · Payment: ${String(data.paymentStatus).toLowerCase()}`,
      data.trackingNumber ? `Tracking: ${data.trackingNumber}` : null,
      data.estimatedDeliveryBy ? `Estimated delivery by ${data.estimatedDeliveryBy}.` : null,
      Array.isArray(data.items) ? `Items: ${(data.items as string[]).join(", ")}.` : null,
    ].filter(Boolean);
    return `${lines.join("\n")}\n\nYou can see the full timeline in your account under Orders.`;
  }

  if (/(return|refund|exchange|damaged|broken)/.test(lower)) {
    return `${policyText("returns")}\n\nIf you tell me your order number and what went wrong, our team can pick it up from there.`;
  }
  if (/(allerg|ingredient|gluten|nut|peanut)/.test(lower)) {
    return policyText("allergens");
  }
  if (/(privacy|data|gdpr)/.test(lower)) {
    return policyText("privacy");
  }
  if (/(terms|legal)/.test(lower)) {
    return policyText("terms");
  }
  if (/(contact|phone|email|address|open|hours|located|location)/.test(lower)) {
    const info = (await getStoreInfo("contact")) as Record<string, unknown>;
    return `You can reach us at ${info.email} or ${info.phone}. We're at ${info.address}, open ${info.hours}. You can also use the contact form at /contact.`;
  }

  if (/(shipping|delivery|deliver|courier|how long)/.test(lower)) {
    const region = detectRegion(message) ?? "Greater Accra";
    const options = await getShippingOptions(region);
    if (options.length === 0) {
      return "I couldn't load delivery options for that region. Please check the shipping page at /policies/shipping or email hello@melosspices.com.";
    }
    const lines = options.map(
      (option) =>
        `• ${option.name} — ${money(option.price)} (${option.minDays === option.maxDays ? `${option.minDays} day${option.minDays === 1 ? "" : "s"}` : `${option.minDays}–${option.maxDays} days`})`,
    );
    return `For ${region}, these are the current delivery options:\n\n${lines.join("\n")}\n\nOrders over GHS 500 qualify for free domestic standard delivery.`;
  }

  const query = cleanQuery(message) || message.trim();
  const results = await searchProducts({ query });
  if (results.length > 0) {
    const lines = results.map(
      (product) =>
        `• ${product.name} — from ${product.fromPrice}${product.inStock ? "" : " (currently out of stock)"}\n  ${product.summary ?? ""}\n  ${product.url}`,
    );
    return `Here are a few matches from our current range:\n\n${lines.join("\n\n")}\n\nTell me the dish you're cooking and I can narrow it down.`;
  }

  const categories = await getCategories();
  return `I couldn't find a product matching that. Our current categories are:\n\n${categories
    .map((category) => `• ${category.name} — /category/${category.slug}`)
    .join("\n")}\n\nYou can also email hello@melosspices.com and our team will help you choose.`;
}

async function runOpenAi(
  history: Array<{ role: "USER" | "ASSISTANT"; content: string }>,
  message: string,
  ctx: ChatbotContext,
): Promise<string> {
  const messages: OpenAiMessage[] = [
    { role: "system", content: systemPrompt(ctx) },
    ...history.slice(-8).map((entry) => ({
      role: entry.role === "USER" ? ("user" as const) : ("assistant" as const),
      content: entry.content,
    })),
    { role: "user", content: message },
  ];

  for (let round = 0; round < 4; round += 1) {
    const response = await callOpenAi(messages);
    if (!response) break;

    const toolCalls = response.tool_calls ?? [];
    if (toolCalls.length > 0) {
      messages.push({ role: "assistant", content: response.content, tool_calls: toolCalls });
      for (const call of toolCalls.slice(0, 4)) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments || "{}") as Record<string, unknown>;
        } catch {
          args = {};
        }
        const result = await executeTool(call.function.name, args, ctx);
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify(result).slice(0, 6000),
        });
      }
      continue;
    }

    if (response.content?.trim()) return response.content.trim();
    break;
  }

  throw new Error("The assistant returned no usable answer.");
}

export interface ChatbotResult {
  conversationId: string;
  reply: string;
  usedAi: boolean;
}

export async function runChatbot(params: {
  message: string;
  conversationId?: string | null;
  ctx: ChatbotContext;
}): Promise<ChatbotResult> {
  const { message, ctx } = params;

  const conversation = params.conversationId
    ? await (() => {
        let query = db.orm.public.ChatbotConversation.where({ id: params.conversationId });
        if (ctx.user) {
          query = query.where({ userId: ctx.user.id });
        } else if (ctx.visitorId) {
          query = query.where({ visitorId: ctx.visitorId });
        }
        return query.first();
      })()
    : null;

  const record =
    conversation ??
    (await db.orm.public.ChatbotConversation.create({
      userId: ctx.user?.id ?? null,
      visitorId: ctx.visitorId ?? null,
      title: message.slice(0, 80),
    }));

  const history = await db.orm.public.ChatbotMessage.where({ conversationId: record.id })
    .where((m) => m.role.in(["USER", "ASSISTANT"]))
    .orderBy((m) => m.createdAt.desc())
    .limit(10)
    .select("role", "content")
    .all();

  await db.orm.public.ChatbotMessage.create({
    conversationId: record.id,
    role: "USER",
    content: message,
  });

  let reply: string;
  let usedAi = false;

  if (aiConfigured) {
    try {
      const ordered = history
        .reverse()
        .filter((entry): entry is { role: "USER" | "ASSISTANT"; content: string } =>
          entry.role === "USER" || entry.role === "ASSISTANT",
        );
      reply = await runOpenAi(ordered, message, ctx);
      usedAi = true;
    } catch (error) {
      logger.warn("Chatbot AI failed; using deterministic fallback", {
        error: error instanceof Error ? error.message : String(error),
      });
      reply = await fallbackReply(message, ctx);
    }
  } else {
    reply = await fallbackReply(message, ctx);
  }

  await db.transaction(async (tx) => {
    await tx.orm.public.ChatbotMessage.create({
      conversationId: record.id,
      role: "ASSISTANT",
      content: reply,
    });
    await tx.orm.public.ChatbotConversation.where({ id: record.id }).update({
      updatedAt: new Date(),
      title: record.title ?? message.slice(0, 80),
    });
  });

  return { conversationId: record.id, reply, usedAi };
}
