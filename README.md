# Melo's Spices

Melo's Spices is a full-stack e-commerce web application for a premium botanical spice brand based in Ghana. It provides a complete online shopping experience for customers and an operations dashboard for managing the business.

## About the Project

This project was built as a practical, real-world commerce platform that covers both the customer-facing store and the internal admin workflow.

### What the platform includes

- **Customer storefront:** Browse the spice catalog, view product details and categories, search products, and learn about the brand.
- **Shopping & checkout:** Add items to a cart, apply coupons, select shipping, and place orders with server-verified pricing.
- **Payments:** Paystack integration for secure payment initialization, verification, and webhook handling.
- **Customer accounts:** Registration/login, order history and invoices, wishlist, saved addresses, profile management, and support.
- **Admin workspace:** Permission-gated dashboard for managing products, categories, inventory, orders, customers, coupons, shipping, content, and staff roles.
- **AI assistant:** A grounded chatbot that answers store/product questions using approved data tools, with a safe fallback when no AI key is configured.
- **Operational reliability:** Transactional order/inventory handling, audit logging, notification outbox tracking, and role-based access control.

> **Status:** complete implementation, not a live-certified production deployment. Paystack,
> SMTP and OpenAI require credentials and end-to-end verification. See
> [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md) before launch.

## Stack

- **Next.js 15.5** (App Router, React 19, Server Components, Server Actions)
- **TypeScript 5.9** strict
- **Tailwind CSS 4.3** (CSS-first `@import "tailwindcss";` + `@theme`) with the Melo's design system (cream, forest, clay, gold, ink, stone)
- **PostgreSQL + Prisma ORM 8** — `numeric` money, transactions, migrations
- **Custom DB-backed authentication** — bcrypt, hashed session tokens, RBAC, audit logs
- **Paystack** — server-side initialisation, verification and signed webhooks
- **OpenAI tool calling** with a deterministic database-grounded fallback
- **Nodemailer** outbox with honest failure tracking
- **Vitest** unit tests + **Playwright** E2E specs

## Quick start

### 1. Install

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

At minimum set `DATABASE_URL` and a strong `AUTH_SECRET` (32+ characters). The checked-in
`.env.example` contains no secrets. `.env` is git-ignored.

### 3. Start PostgreSQL

With Docker:

```bash
docker compose up -d api
```

This repository's local development used an isolated PostgreSQL 18 cluster on port **5433**
because Docker was unavailable:

```bash
"/c/Program Files/PostgreSQL/18/bin/pg_ctl.exe" -D ".pgdata" -l ".pgdata/server.log" -o "-p 5433" start
```

Update `DATABASE_URL` to match whichever database you use.

### 4. Migrate and seed

```bash
npm run db:generate        # emit the Prisma 8 contract into src/prisma
npm run db:migrate:deploy  # apply on-disk migrations (or db:migrate to plan + apply)
npm run db:seed
```

The seed refuses to run when `NODE_ENV=production`.

### 5. Run

```bash
npm run dev
```

Open <http://localhost:3000>.

## Demo accounts (development only)

Demo role credentials are **not shown on the login or registration pages**.  
See [`docs/DEMO_LOGINS.md`](docs/DEMO_LOGINS.md) for the seeded development accounts.

Never use demo accounts in production. Rotate or remove them before launch.

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Emit the Prisma contract and build for production |
| `npm run start` | Start the production server |
| `npm run typecheck` | TypeScript strict check |
| `npm run lint` | ESLint 9 flat config |
| `npm test` | Vitest unit suite |
| `npm run test:watch` | Vitest watch mode |
| `npm run test:e2e` | Playwright E2E suite (production build) |
| `npm run verify` | Typecheck + lint + unit tests |
| `npm run db:migrate` | Plan and apply migrations from contract changes |
| `npm run db:migrate:deploy` | Apply on-disk migrations in production |
| `npm run db:seed` | Seed roles, products, shipping, demo orders |
| `npm run db:studio` | Prisma Studio |

## Project structure

```
prisma/
  schema.prisma               # source of truth for the data model
  seed.ts                     # permissions, roles, catalogue, shipping, demo data
  migrations/                 # applied SQL migrations
src/
  app/
    (storefront)/             # home, shop, product, categories, search, content
    account/                  # orders, invoice, wishlist, addresses, profile, support
    admin/                    # permission-gated dashboard and operations
    api/                      # auth, cart, checkout, payments, webhook, chatbot, health
  components/                 # UI primitives and feature components
  lib/
    auth/                     # password, session, RBAC, tokens, audit
    security/                 # origin checks, rate limiter
    validation/               # Zod schemas
    cart.ts, pricing.ts       # server-authoritative cart and quote logic
    orders.ts                 # creation, reservation, settlement, transitions, refunds
    paystack.ts, payments.ts  # PSP client and idempotent settlement
    chatbot.ts                # allow-listed tools + fallback
    money.ts                  # Decimal helpers
tests/e2e/                    # Playwright specs
docs/                         # architecture, API, DB, security, testing, deployment
```

## Core guarantees

- **Server-authoritative pricing.** Cart, quote and checkout recalculate every price, coupon,
  shipping fee and tax on the server. Client totals are never trusted.
- **No fake paid states.** An order is `PAID` only after server-side Paystack verification or
  an explicitly recorded manual settlement. Redirects alone never mark an order paid.
- **Idempotent settlement.** Webhook and callback verification share one settlement path;
  replaying an event does not double-charge, double-deduct or duplicate notifications.
- **Atomic inventory.** Stock reservation, deduction and release run in transactions with
  conditional updates to prevent overselling.
- **Server-enforced RBAC.** 27 permissions across 6 roles; every admin page and action checks
  the permission, not just the navigation.
- **Grounded assistant.** The model may only call allow-listed tools with ownership checks;
  it cannot run arbitrary SQL. No API key triggers a deterministic database-grounded fallback.
- **Honest operations.** Notification failures are recorded as failures; no placeholder
  success states.

## Documentation

- [`docs/PROJECT_ROADMAP.md`](docs/PROJECT_ROADMAP.md) — audit, assumptions, phase tracker
- [`docs/SYSTEM_ARCHITECTURE.md`](docs/SYSTEM_ARCHITECTURE.md) — topology and workflows
- [`docs/DATABASE_DESIGN.md`](docs/DATABASE_DESIGN.md) — entities and invariants
- [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md) — endpoints and admin actions
- [`docs/SECURITY_CHECKLIST.md`](docs/SECURITY_CHECKLIST.md) — controls and production gates
- [`docs/TESTING_STRATEGY.md`](docs/TESTING_STRATEGY.md) — automated and manual QA
- [`docs/DEPLOYMENT_GUIDE.md`](docs/DEPLOYMENT_GUIDE.md) — deployment and integrations
- [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md) — what is not live-verified

## License

Proprietary — Melo's Spices. All rights reserved.
