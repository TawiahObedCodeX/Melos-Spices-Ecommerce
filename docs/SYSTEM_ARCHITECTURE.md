# System Architecture

> Melo's Spices — premium botanical spice commerce platform

## 1. Stack

| Layer | Choice | Rationale |
|---|---|---|
| Runtime | Node.js 20+ (verified on 26) | LTS-class runtime |
| Framework | Next.js 15 (App Router, RSC) | SSR/SEO, route handlers, server actions |
| Language | TypeScript 5.9 strict | Compile-time safety |
| UI | Tailwind CSS 4.3 (CSS-first `@import "tailwindcss";` + `@theme`) + shadcn-style primitives | Design tokens, accessible components |
| Database | PostgreSQL 16+ (local development runs 18) | Relational integrity, decimals, transactions |
| ORM | Prisma ORM 8 | Typed data access, contract + migrations |
| Auth | First-party DB sessions + bcrypt | No third-party lock-in; full RBAC control |
| Payments | Paystack (server-side init/verify/webhook) | Ghana-first cards + mobile money |
| AI | OpenAI Chat Completions with tool calling | Grounded, permission-scoped support assistant |
| Email | Nodemailer SMTP + outbox | Provider-agnostic, retryable |
| Tests | Vitest, Playwright | Unit/integration and E2E |
| Hosting | Vercel + managed Postgres (target) | Matches Next.js deployment model |

## 2. High-level topology

```
Browser
  │  HTTPS, httpOnly session cookie
  ▼
Next.js (Vercel)
  ├─ RSC pages / server actions ── Prisma ── PostgreSQL
  ├─ Route handlers (/api/*) ───── Prisma ── PostgreSQL
  ├─ Paystack init/verify ◄──── HTTPS ────► api.paystack.co
  ├─ Webhook endpoint ◄──── signed POST ── Paystack
  ├─ OpenAI Chat Completions ◄─ HTTPS ───► api.openai.com
  └─ SMTP ────────────────────────────────► Email provider
```

There is no separate backend service. All privileged logic lives in server-only modules
(`src/lib/**` and admin server actions) and is reachable only through authenticated route
handlers, server actions, or server components. Client components never import Prisma or
secrets.

## 3. Layered structure

```
src/
├─ app/                    # routes (storefront, auth, account, admin, api)
├─ components/             # UI primitives + feature components
├─ lib/
│  ├─ db.ts                # Prisma singleton
│  ├─ env.ts               # validated server env
│  ├─ auth/                # password, session, RBAC, tokens, audit
│  ├─ catalogue.ts         # product queries, filters, facets
│  ├─ cart.ts              # cart resolution, repricing, merge
│  ├─ cart-cookie-core.ts  # pure HMAC guest-cart encode/decode
│  ├─ cart-client.ts       # browser cart mutation helper
│  ├─ pricing.ts           # quotes, shipping, coupons, tax
│  ├─ orders.ts            # creation, reservation, settlement, transitions
│  ├─ payments.ts          # payment orchestration
│  ├─ paystack.ts          # Paystack client + signature verification
│  ├─ chatbot.ts           # assistant, allow-listed tools, fallback
│  ├─ notifications.ts     # in-app + email outbox
│  ├─ email.ts             # SMTP transport and templates
│  ├─ money.ts             # Decimal helpers (pure)
│  ├─ policies.ts          # policy content
│  ├─ security/            # rate limit, origin checks
│  └─ validation/          # zod schemas
├─ test/                   # Vitest `server-only` alias stub
tests/e2e/                 # Playwright specs
```

**Dependency rule:** `app → server → lib → db`. Shared pure logic (money, state transitions,
coupon math) has no I/O so it can be unit tested.

## 4. Rendering strategy

- Storefront pages: server components with dynamic DB reads; product pages use
  `generateMetadata`, canonical URLs and JSON-LD. Catalogue pages are dynamic (prices and
  stock are authoritative).
- Cart, checkout, account, admin: authenticated/dynamic, never cached.
- Static content pages (about, policies, FAQ) are server-rendered with metadata.
- Images: `next/image`, explicit dimensions, local optimisation.
- Mutations: server actions for forms; JSON route handlers for cart, chatbot, and webhooks.

## 5. Trust boundaries

| Boundary | Control |
|---|---|
| Client → server | zod validation, server-side price/stock/tax recalculation |
| Anonymous → customer | signed guest cart, rate-limited auth endpoints |
| Customer → admin | session + role + explicit permission checks per route/action |
| Paystack → server | HMAC-SHA512 signature over raw body; amount/currency/reference checks |
| Chatbot → data | allow-listed tools; ownership checks; no arbitrary SQL |
| Server → external | secrets only in server env; timeouts; graceful fallback |

## 6. Critical workflows

### Checkout (Paystack)
1. Revalidate cart, prices, stock and coupon server-side.
2. In one DB transaction: create order + items, reserve inventory, create payment attempt,
   record audit event, clear cart.
3. Initialise Paystack transaction with the server-computed amount and unique reference.
4. Customer pays; redirect returns to `/checkout/callback`.
5. Server calls Paystack verify; **only** a verified `success` with matching amount/currency
   marks payment paid and transitions the order. Webhook does the same idempotently.
6. Duplicate webhooks are ignored via unique `Payment.reference` and status guards.

### Inventory
- `Inventory.quantity` = physical on-hand. `reserved` = allocated to open orders.
- `available = quantity - reserved`.
- Reservation uses a conditional `updateMany` (`quantity - reserved >= qty`) inside a
  transaction, preventing oversell under concurrency.
- Fulfilment (`PACKED`) converts reservation to deduction; cancellation releases reservation;
  returns restore quantity.

### Chatbot
- Session-scoped conversation persisted in DB.
- Model may call only: `searchProducts`, `getProductDetails`, `getShippingInformation`,
  `getStorePolicies`, `getCustomerOrders`, `getOrderTracking`, `createSupportTicket`.
- Tools run server-side with the authenticated user's ID; order lookups require ownership.
- No key → deterministic retrieval assistant over the same tools (clearly labelled).
- Rate limits per user/IP; escalation creates a support ticket.

## 7. Error handling & observability

- Typed `AppError` with safe messages; unexpected errors are logged with a correlation ID and
  returned as generic 500s.
- Structured JSON logs to stdout (ingestible by Vercel/Logtail/Datadog).
- `AuditLog` for privileged and security-relevant actions.
- `/api/health` reports app + database status.
- Notification attempts recorded with status/error for retry and monitoring.
- Payment and webhook events recorded in `Payment`/`AuditLog`.

## 8. Scalability

- Stateless app instances; sessions and carts in PostgreSQL.
- Indexed query paths (slug, status, category, order number, user, timestamps).
- Cursor/page pagination on listings.
- No in-process state required for correctness (rate limiting is in-memory per instance;
  replace with Redis for multi-region scale — documented limitation).
- Upload abstraction ready for S3-compatible object storage.

## 9. Architecture decisions

| ID | Decision | Consequence |
|---|---|---|
| AD-1 | Custom DB session auth instead of NextAuth | Full control of session revocation, RBAC, audit; we own the security code |
| AD-2 | Server-computed order totals, never client totals | Prevents price tampering |
| AD-3 | Paystack verification from server + webhook | Prevents fake "paid" redirects |
| AD-4 | Tool-calling AI, no raw SQL | Prevents data exfiltration / destructive actions |
| AD-5 | Guest cart in signed cookie, DB cart when signed in | No anonymous DB bloat; safe merge on login |
| AD-6 | Decimal money + integer pesewas at PSP boundary | No floating-point drift |
| AD-7 | Soft delete for catalogue/financial records | Auditability and referential integrity |
