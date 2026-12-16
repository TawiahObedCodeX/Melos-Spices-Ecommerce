import { z } from "zod";
import { GHANA_REGIONS } from "@/lib/constants";

const trimmed = (min: number, max: number, label = "This field") =>
  z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address.")
  .max(254);

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be 128 characters or fewer.")
  .regex(/[A-Za-z]/, "Password must include a letter.")
  .regex(/[0-9]/, "Password must include a number.");

export const registerSchema = z.object({
  name: trimmed(2, 80, "Name"),
  email: emailSchema,
  password: passwordSchema,
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  marketingOptIn: z.boolean().optional().default(false),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(128),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const profileSchema = z.object({
  name: trimmed(2, 80, "Name"),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
});

export const addressSchema = z.object({
  label: trimmed(1, 40, "Label").default("Home"),
  fullName: trimmed(2, 100, "Full name"),
  phone: trimmed(7, 30, "Phone"),
  line1: trimmed(3, 160, "Address line"),
  line2: z.string().trim().max(160).optional().or(z.literal("")),
  city: trimmed(2, 80, "City"),
  region: z.enum(GHANA_REGIONS, { errorMap: () => ({ message: "Select a Ghana region." }) }),
  postalCode: z.string().trim().max(20).optional().or(z.literal("")),
  country: z.string().trim().default("Ghana"),
  digitalAddress: z.string().trim().max(40).optional().or(z.literal("")),
  landmark: z.string().trim().max(160).optional().or(z.literal("")),
  deliveryInstructions: z.string().trim().max(500).optional().or(z.literal("")),
  isDefault: z.boolean().optional().default(false),
});

export const cartItemSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.coerce.number().int().min(0).max(99),
  mode: z.enum(["add", "set", "remove"]).default("add"),
}).refine((v) => v.mode === "remove" || v.quantity >= 1, {
  message: "Quantity must be at least 1.",
  path: ["quantity"],
});

export const checkoutQuoteSchema = z.object({
  region: z.enum(GHANA_REGIONS),
  shippingMethodId: z.string().min(1),
  couponCode: z.string().trim().max(40).optional().or(z.literal("")),
});

export const checkoutSchema = z.object({
  fullName: trimmed(2, 100, "Full name"),
  email: emailSchema,
  phone: trimmed(7, 30, "Phone"),
  line1: trimmed(3, 160, "Address line"),
  line2: z.string().trim().max(160).optional().or(z.literal("")),
  city: trimmed(2, 80, "City"),
  region: z.enum(GHANA_REGIONS),
  digitalAddress: z.string().trim().max(40).optional().or(z.literal("")),
  landmark: z.string().trim().max(160).optional().or(z.literal("")),
  deliveryInstructions: z.string().trim().max(500).optional().or(z.literal("")),
  shippingMethodId: z.string().min(1, "Choose a delivery method."),
  couponCode: z.string().trim().max(40).optional().or(z.literal("")),
  paymentProvider: z.enum(["PAYSTACK", "CASH_ON_DELIVERY"]),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
  saveAddress: z.boolean().optional().default(true),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: "You must accept the terms." }) }),
});

export const reviewSchema = z.object({
  productId: z.string().min(1),
  orderItemId: z.string().optional().or(z.literal("")),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().or(z.literal("")),
  body: trimmed(10, 2000, "Review"),
});

export const productSchema = z.object({
  name: trimmed(2, 120, "Product name"),
  slug: z
    .string()
    .trim()
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug can only contain lowercase letters, numbers and hyphens.")
    .optional()
    .or(z.literal("")),
  sku: trimmed(2, 60, "SKU"),
  description: trimmed(20, 8000, "Description"),
  shortDescription: z.string().trim().max(300).optional().or(z.literal("")),
  categoryId: z.string().min(1, "Choose a category."),
  brand: z.string().trim().max(80).default("Melo's Spices"),
  ingredients: z.string().trim().max(1000).optional().or(z.literal("")),
  countryOfOrigin: z.string().trim().max(80).default("Ghana"),
  netWeight: z.string().trim().max(40).optional().or(z.literal("")),
  basePrice: z.coerce.number().min(0.01, "Price must be greater than zero.").max(1_000_000),
  compareAtPrice: z.coerce.number().min(0).max(1_000_000).optional().nullable(),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("DRAFT"),
  isFeatured: z.boolean().optional().default(false),
  isBestSeller: z.boolean().optional().default(false),
  seoTitle: z.string().trim().max(70).optional().or(z.literal("")),
  seoDescription: z.string().trim().max(170).optional().or(z.literal("")),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).optional().default([]),
  images: z
    .array(
      z.object({
        url: z.string().trim().min(1, "Image URL is required.").max(1000),
        alt: z.string().trim().max(160).default(""),
      }),
    )
    .max(8)
    .optional()
    .default([]),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        name: trimmed(1, 40, "Variant name"),
        sku: trimmed(2, 60, "Variant SKU"),
        price: z.coerce.number().min(0.01).max(1_000_000),
        compareAtPrice: z.coerce.number().min(0).max(1_000_000).optional().nullable(),
        weightGrams: z.coerce.number().int().min(1).max(1_000_000).optional().nullable(),
        isDefault: z.boolean().optional().default(false),
        isActive: z.boolean().optional().default(true),
        quantity: z.coerce.number().int().min(0).max(1_000_000).default(0),
        lowStockThreshold: z.coerce.number().int().min(0).max(100_000).default(10),
        batchNumber: z.string().trim().max(60).optional().or(z.literal("")),
        expiresAt: z.string().trim().optional().or(z.literal("")),
      }),
    )
    .min(1, "At least one variant is required."),
});

export const categorySchema = z.object({
  name: trimmed(2, 80, "Category name"),
  slug: z
    .string()
    .trim()
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens.")
    .optional()
    .or(z.literal("")),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  imageUrl: z.string().trim().max(1000).optional().or(z.literal("")),
  position: z.coerce.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().optional().default(true),
});

export const couponSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,40}$/, "Use 3–40 letters, numbers, hyphens or underscores."),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  type: z.enum(["PERCENTAGE", "FIXED"]),
  value: z.coerce.number().min(0.01).max(1_000_000),
  scope: z.enum(["ORDER", "PRODUCT", "CATEGORY"]).default("ORDER"),
  minOrderAmount: z.coerce.number().min(0).optional().nullable(),
  maxDiscountAmount: z.coerce.number().min(0).optional().nullable(),
  startsAt: z.string().min(1),
  endsAt: z.string().optional().or(z.literal("")),
  usageLimit: z.coerce.number().int().min(1).optional().nullable(),
  perUserLimit: z.coerce.number().int().min(1).max(100).default(1),
  isActive: z.boolean().optional().default(true),
  appliesToProductId: z.string().optional().or(z.literal("")),
  appliesToCategoryId: z.string().optional().or(z.literal("")),
});

export const inventoryAdjustSchema = z.object({
  variantId: z.string().min(1),
  mode: z.enum(["RESTOCK", "ADJUSTMENT", "RETURN"]),
  quantity: z.coerce.number().int().refine((value) => value !== 0, "Quantity cannot be zero.").refine((value) => Math.abs(value) <= 100_000, "Quantity is too large."),
  note: trimmed(2, 300, "Note"),
  batchNumber: z.string().trim().max(60).optional().or(z.literal("")),
  expiresAt: z.string().trim().optional().or(z.literal("")),
});

export const orderStatusSchema = z.object({
  status: z.enum([
    "PAID",
    "CONFIRMED",
    "PROCESSING",
    "PACKED",
    "SHIPPED",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
    "REFUNDED",
    "FAILED",
  ]),
  note: z.string().trim().max(1000).optional().or(z.literal("")),
  cancellationReason: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const refundSchema = z.object({
  orderId: z.string().min(1),
  amount: z.coerce.number().min(0.01),
  reason: trimmed(3, 1000, "Reason"),
});

export const supportReplySchema = z.object({
  conversationId: z.string().min(1),
  body: trimmed(1, 5000, "Message"),
  status: z.enum(["OPEN", "PENDING", "RESOLVED", "CLOSED"]).optional(),
  isInternal: z.boolean().optional().default(false),
});

export const contactSchema = z.object({
  name: trimmed(2, 100, "Name"),
  email: emailSchema,
  subject: trimmed(3, 160, "Subject"),
  message: trimmed(10, 5000, "Message"),
});

export const newsletterSchema = z.object({ email: emailSchema });

export const settingsSchema = z.object({
  storeName: trimmed(2, 80, "Store name"),
  supportEmail: emailSchema,
  supportPhone: trimmed(7, 30, "Support phone"),
  freeShippingThreshold: z.coerce.number().min(0).max(1_000_000).optional().nullable(),
  codEnabled: z.boolean().optional().default(false),
  paystackEnabled: z.boolean().optional().default(true),
  aiEnabled: z.boolean().optional().default(true),
  announcement: z.string().trim().max(300).optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
});

export const shippingMethodSchema = z.object({
  name: trimmed(2, 80, "Name"),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,40}$/, "Use 2–40 uppercase letters, numbers, hyphens or underscores."),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  zoneId: z.string().min(1, "Choose a zone."),
  price: z.coerce.number().min(0).max(100_000),
  minDays: z.coerce.number().int().min(0).max(90),
  maxDays: z.coerce.number().int().min(0).max(120),
  isActive: z.boolean().optional().default(true),
  isPickup: z.boolean().optional().default(false),
});

export const staffSchema = z.object({
  name: trimmed(2, 80, "Name"),
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(["SUPER_ADMIN", "ADMIN", "INVENTORY_MANAGER", "ORDER_MANAGER", "CUSTOMER_SUPPORT"]),
});

export const chatbotSchema = z.object({
  message: trimmed(1, 2000, "Message"),
  conversationId: z.string().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type CouponInput = z.infer<typeof couponSchema>;
