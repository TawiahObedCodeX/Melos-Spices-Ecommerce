# Melo's Spices — Codebase Audit (evidence-based)

**Date:** 2026-12-21 (local workspace audit)  
**Scope:** Existing Next.js App Router application in this repository. This is an improvement audit, not a rewrite plan.

## 1. Audit method

Evidence reviewed (actual implementation/config):

- Root config: `package.json`, `package-lock.json` (present), `.env.example`, `.gitignore`, `.dockerignore`, `docker-compose.yml`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `prisma.config.ts`, `README.md`, existing `docs/*`.
- Database: `prisma/schema.prisma`, `prisma/migrations/*` (present), `prisma/seed.ts` (present), `src/lib/db.ts`.
- Core libs: `src/lib/env.ts`, `errors.ts`, `utils.ts`, `money.ts`, `cart*.ts`, `pricing.ts`, `orders.ts`, `payments.ts`, `paystack.ts`, `email.ts`, `notifications.ts`, `store-settings.ts`, `chatbot.ts`, `auth/*`, `security/*`, `validation/schemas.ts`.
- API routes: all `src/app/api/**/route.ts` handlers (auth, cart, checkout, quote, payments verify, paystack webhook, orders cancel, reviews, wishlist, account, admin analytics/uploads, contact/newsletter, shipping, health, chatbot).
- App surfaces: auth/storefront/admin route structure, checkout callback/success pages, admin actions (`src/app/admin/actions.ts`).
- Checks run (baseline): `npm run typecheck` (pass), `npm run lint` (pass, 2 warnings), `npm run test` (pass, 6 files / 61 tests).

Not performed (environment/safety limits):

- No production DB connection, no migrations applied/reset, no destructive DB commands.
- No Playwright E2E execution (browser/runtime not exercised in this pass).
- No live Paystack/SMTP/OpenAI credential verification.
- No full manual UI click-through in a running browser.

## 2. Existing architecture (actual)

- **Style:** modular monolith (Next.js App Router) with server-first rendering.
- **Presentation:** `src/app/(storefront)/*`, `src/app/(auth)/*`, `src/app/admin/*`, `src/components/*`.
- **API/server boundary:** route handlers in `src/app/api/*`; server actions in `src/app/admin/actions.ts`; server-only business logic in `src/lib/*`.
- **Data access:** Prisma 8 contract/runtime client via `src/lib/db.ts` (`postgres()` + generated `@/prisma/contract`/contract.json). Queries are mostly centralized in lib modules (cart/pricing/orders/payments/chatbot/catalogue).
- **Auth:** custom DB-backed sessions (`Session` table, hashed token cookie), bcrypt passwords, RBAC permissions (`src/lib/auth/permissions.ts`), email verification/reset tokens.
- **Payments:** Paystack initialize/verify/webhook (`src/lib/paystack.ts`, `payments.ts`, webhook route, verify route, checkout route).
- **Email:** Nodemailer outbox-style `Notification` record + SMTP send (`src/lib/email.ts`).
- **AI:** OpenAI tool-calling with allow-listed DB tools + deterministic fallback (`src/lib/chatbot.ts`).

## 3. Functional modules present

Present and implemented in code:

- Storefront: home, shop, categories/category, product detail, search, about/contact/faq/policies, new/best/gift/offers.
- Cart: signed guest cookie cart + DB cart merge on login; server-side cart resolution.
- Wishlist: API + account UI.
- Auth: register, login, logout, email verification, resend verification, forgot/reset password.
- Account: profile, addresses, orders, order detail/invoice, wishlist, support, notifications.
- Checkout: quote, checkout creation, Paystack callback/verify, success page, COD option.
- Orders: creation, status transitions, cancellation, history, tracking fields.
- Payments: Paystack init/verify/webhook, stored payment records.
- Inventory: reservation/release/deduction, inventory transactions, admin adjustments.
- Promotions/coupons, reviews/moderation, notifications, support/contact, chatbot.
- Admin: dashboard/analytics, products/categories/inventory, orders/payments/refunds/shipping, customers/staff, promotions, reviews, support, chatbot, notifications, settings, audit, reports.

Not fully validated end-to-end in this pass: live SMTP delivery, live Paystack sandbox/production flow, OpenAI live responses, Playwright E2E flows.

## 4. Database architecture (observed)

- PostgreSQL + Prisma schema (`prisma/schema.prisma`) with enums, money as `Decimal(12,2)`, timestamps, relations/indexes/unique constraints.
- Key models: User/Role/Permission/Session/tokens, Product/Category/Variant/Inventory/Image/Tag/Review, Cart/CartItem/Wishlist, Order/OrderItem/OrderStatusHistory/Address/Payment/Refund/Shipment, Coupon/CouponUsage, Notification, Support/Chatbot, StoreSettings, AuditLog.
- Good integrity patterns: unique email/slug/SKU/token hashes, FK relations, coupon usage tracking, inventory transaction ledger, `reservationReleased` flag on order.
- Risk/attention: schema/migrations not runtime-verified in this audit; custom Prisma 8 RC/contract package mix requires careful compatibility handling.

## 5. Security review summary (high level)

Strengths:

- Password hashing with bcrypt; session tokens hashed at rest.
- Zod validation on many inputs.
- Same-origin checks on most mutating cookie-auth endpoints.
- Rate limiting on sensitive endpoints.
- RBAC permission checks server-side.
- Paystack webhook HMAC SHA512 verification; idempotent settlement; amount/currency checks.
- Server-authoritative cart/pricing/checkout totals.
- Guest cart cookie is signed.
- Security headers/CSP in `next.config.ts` (with documented tradeoffs).

Issues found/fixed in this pass:

- **Fixed:** payment amount/currency mismatch could leave order/payment state inconsistent and stock reserved (`src/lib/orders.ts`).
- **Fixed:** cancelled orders with captured payments were auto-marked refunded without actual refund processing (`src/lib/orders.ts`).
- **Fixed:** origin check was brittle/duplicated and not using normalized trusted app origin (`src/lib/security/origin.ts`, `src/lib/api-helpers.ts`).
- **Fixed:** admin upload endpoint missing same-origin + rate limit (`src/app/api/admin/uploads/route.ts`).
- **Fixed:** review edit path lacked rate limit and did not force re-moderation (`src/app/api/reviews/route.ts`).

Residual risks (not fully remediated):

- In-memory rate limiter is not shared across instances.
- CSP allows `'unsafe-inline'`/`'unsafe-eval'` (needed by current stack/integrations; tighten with nonce strategy when feasible).
- No centralized CSRF token framework; relies on SameSite + Origin checks.
- Local `.env` exists in workspace (gitignored) — operators must ensure no secrets are committed.
- Docker compose contains development defaults (not production secrets).

## 6. Performance observations

Strengths:

- Server-side pricing/cart resolution; selective Prisma includes in key flows.
- Store settings cached (`unstable_cache`).
- Image optimization configured.
- Pagination/constants exist for admin/shop.

Risks / future work:

- Some admin/report pages may load large datasets (needs query-level verification under load).
- In-memory rate limiter and no distributed cache/job queue (acceptable for current scale).
- N+1 risk should be rechecked on admin list pages with real data volumes.

## 7. Maintainability / technical debt

- Good: clear domain-oriented libs (`orders`, `pricing`, `cart`, `payments`, `auth`), typed schemas, consistent error helper.
- Debt:
  - Prisma 8 RC/contract package combination is unconventional/fragile; changes require extreme care.
  - Mixed patterns (route handlers + server actions + large admin actions file).
  - Limited automated tests for critical money/order/payment integration paths.
  - Some docs are broad; needed architecture/ops docs added in this pass.
  - `refreshOrderRating` utility exists but moderation flow computes inline (minor duplication).

## 8. Prioritized findings

### Critical

- Payment mismatch/currency mismatch could leave reserved stock and ambiguous order state (fixed).
- Captured payment auto-marked refunded on cancellation without refund record (fixed).

### High

- Upload endpoint missing origin/rate-limit defense-in-depth (fixed).
- Origin check brittleness across prox
