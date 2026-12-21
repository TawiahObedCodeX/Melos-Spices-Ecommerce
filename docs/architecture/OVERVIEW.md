# Architecture Overview (Melo's Spices)

## Shape

- **Modular monolith** on Next.js App Router (React 19, TypeScript strict).
- Server-first: pages/layouts/components render on server where possible; client components used for interactive forms/widgets.
- Business logic lives in `src/lib/*` (domain-oriented modules) and is called by route handlers/server actions.

## Layers (practical)

- **Presentation:** `src/app/*`, `src/components/*`.
- **Application/use-case logic:** route handlers (`src/app/api/**/route.ts`), admin server actions (`src/app/admin/actions.ts`), orchestration helpers in `src/lib`.
- **Domain/business rules:** pricing, cart, order/payment state transitions, permissions, validation schemas (`src/lib/pricing.ts`, `orders.ts`, `cart.ts`, `auth/permissions.ts`, `validation/*`).
- **Infrastructure:** Prisma/Postgres (`src/lib/db.ts`, `prisma/*`), Paystack (`paystack.ts`), SMTP/email (`email.ts`), OpenAI chatbot (`chatbot.ts`), env (`env.ts`).

## Key boundaries

- **Auth/session:** DB-backed hashed session cookie (`src/lib/auth/session.ts`); RBAC in `src/lib/auth/permissions.ts`.
- **Cart/checkout:** guest cart signed cookie (`cart-cookie-core.ts`) + DB cart; server resolves prices/stock (`cart.ts`), server quotes totals (`pricing.ts`), checkout creates order + reserves stock (`orders.ts`).
- **Payments:** server initializes/verifies Paystack; webhook verifies HMAC signature; settlement is idempotent and amount/currency checked (`paystack.ts`, `payments.ts`, `orders.ts`, `api/webhooks/paystack`).
- **Inventory:** reservation on order create, release on failure/cancel, deduction on successful settlement; movements recorded in `InventoryTransaction`.
- **Admin:** permission-gated pages/actions; audit logging for sensitive operations.

## Config & safety

- Env validated at startup (`src/lib/env.ts`); `.env.example` documents required vars.
- No real secrets committed; `.env` is gitignored.
- Security headers/CSP in `next.config.ts`.
- Same-origin checks on mutating cookie-auth endpoints (`src/lib/security/origin.ts`).

## Guidance for changes

- Keep pricing/payment/inventory/order rules server-side.
- Reuse existing module owners before adding new abstractions.
- For schema changes: inspect Prisma schema + migrations + affected queries; never reset prod DB.
