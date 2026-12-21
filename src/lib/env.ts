import "server-only";
import { z } from "zod";

const booleanString = z
  .enum(["true", "false", "1", "0", ""])
  .optional()
  .transform((value) => value === "true" || value === "1");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DIRECT_URL: z.string().optional(),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  SESSION_COOKIE_NAME: z.string().default("melos_session"),
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(720),

  SMTP_HOST: z.string().optional().default(""),
  SMTP_PORT: z.coerce.number().int().optional().default(587),
  SMTP_SECURE: booleanString,
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASSWORD: z.string().optional().default(""),
  EMAIL_FROM: z.string().default("Melo's Spices <no-reply@melosspices.com>"),

  PAYSTACK_SECRET_KEY: z.string().optional().default(""),
  PAYSTACK_PUBLIC_KEY: z.string().optional().default(""),
  PAYSTACK_WEBHOOK_SECRET: z.string().optional().default(""),
  PAYSTACK_BASE_URL: z.string().url().default("https://api.paystack.co"),
  PAYSTACK_CALLBACK_URL: z.string().optional().default(""),

  OPENAI_API_KEY: z.string().optional().default(""),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  OPENAI_BASE_URL: z.string().url().default("https://api.openai.com/v1"),
  AI_MAX_REQUESTS_PER_HOUR: z.coerce.number().int().positive().default(30),

  STORE_CURRENCY: z.string().default("GHS"),
  DEFAULT_TAX_RATE: z.string().default("0"),
  FREE_SHIPPING_THRESHOLD: z.string().default("500.00"),

  UPLOAD_DIR: z.string().default("./public/uploads"),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  HEALTH_CHECK_TOKEN: z.string().optional().default(""),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
  // Fail loudly at startup rather than silently running with insecure defaults.
  throw new Error(`Invalid environment configuration:\n${issues.join("\n")}`);
}

export const env = parsed.data;

export const isProduction = env.NODE_ENV === "production";
export const isDevelopment = env.NODE_ENV === "development";
export const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

/**
 * Trusted public origin derived from the configured app URL.
 * Use this for server-side origin checks and link generation; never trust
 * request Host/Origin headers alone for security-sensitive flows.
 */
export const appOrigin = new URL(appUrl).origin;

export const paystackConfigured = Boolean(env.PAYSTACK_SECRET_KEY);
export const emailConfigured = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD);
export const aiConfigured = Boolean(env.OPENAI_API_KEY);
