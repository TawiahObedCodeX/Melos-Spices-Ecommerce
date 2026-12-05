# Melo's Spices — Project Roadmap & Completion Tracker

> Last updated: 2026-12-04
> Status legend: ✅ complete in code and verified locally · 🟡 implemented, awaiting live
> credentials or operational setup · ⬜ not started · ⛔ blocked on credentials/decision
>
> **Production readiness:** not yet. Automated checks pass and core flows are implemented,
> but live Paystack/SMTP/OpenAI verification, shared rate limiting, and a penetration test are
> still pending. Do not describe the platform as production-certified. See
> `docs/KNOWN_LIMITATIONS.md`.

## 0. Pre-Implementation Audit

**Audit date:** 2026-12-03
**Workspace:** `C:\Users\CodeX-Tech-Profess\Desktop\Melos-Spices-Ecommerce`

### Findings

| Area | Finding |
|---|---|
| Existing files | **None.** The directory contained zero files and zero sub-directories. |
| Framework / dependencies | None. No `package.json`, lockfile, or `node_modules`. |
| Architecture | None. No routes, components, API layer, or database. |
| Environment variables | No `.env*` files existed, therefore no secrets were present or exposed. |
| Database | No database, migrations, schema, or data. Nothing to preserve. |
| Authentication | None. |
| Integrations | None configured (Paystack, OpenAI, email, storage). |
| Incomplete / broken features | None — no prior implementation. |
| Reusable assets | None. |
| Data preservation risk | None. |

### Decision

Proceed as a **greenfield build**. No existing files will be deleted or overwritten. The
architecture below is chosen to satisfy the master specification while remaining operable
by a small team.

### Tooling detected

- Node.js v26.13.1
- npm 11.20.0
- Git 2.56.1
- Docker 29.9.3 installed, **daemon not running** (local PostgreSQL container cannot start
  until Docker Desktop is launched)
- PostgreSQL client not installed on the host

### Assumptions requiring business-owner approval

1. **Currency:** GHS is the store currency; all money stored as `Decimal(12,2)`.
2. **Merchant of record:** Melo's Spices, Ghana. Paystack is the primary PSP.
3. **Tax:** configurable VAT rate (default 0% until the merchant supplies a rate and
   registration status). Tax is computed server-side from `TaxConfiguration`.
4. **Delivery:** Ghana-first shipping zones with configurable fees; international shipping
   is configurable but disabled until rates are approved.
5. **Order cancellation:** customers may request cancellation until an order is `PACKED`;
   admins decide. Delivered orders go through the return/refund workflow.
6. **Email sender:** `no-reply@melosspices.com` (placeholder domain) must be replaced with a
   verified sending domain before production.
7. **AI provider:** OpenAI `gpt-4o-mini` by default, configurable through `OPENAI_MODEL`.
8. **Payment channels:** Paystack card + mobile money; cash-on-delivery can be enabled by
   store settings for Accra pickup/local delivery only.
9. **Image hosting:** local `/public/images` in development; S3-compatible storage adapter is
   documented for production uploads. Product seed images are bundled locally.
10. **Ghana Post GPS:** digital address is a validated free-text field; live Ghana Post GPS
    lookup is out of scope unless a licensed API is supplied.

---

## Phase tracker

| # | Phase | Status | Notes |
|---|---|---|---|
| 1 | Project foundation | ✅ | Next.js 15 App Router, strict TS, Tailwind design system, Prisma, env validation, error handling, lint/format, docs |
| 2 | Database architecture | ✅ | 40+ normalized Prisma models, enums, indexes, soft deletes, Decimal money, seed data |
| 3 | Authentication & authorization | ✅ | DB-backed sessions, email verification, reset, RBAC permissions, audit logs, admin guard |
| 4 | Customer storefront | ✅ | Home, shop, categories, product, search, collections, offers, content/policy pages |
| 5 | Product management | ✅ | Admin CRUD, variants, images, SEO fields, filters/sorting |
| 6 | Cart & wishlist | ✅ | Guest signed cookie cart, DB cart, merge on login, server repricing, stock validation |
| 7 | Checkout & payments | 🟡 | Multi-step checkout, COD, Paystack init/verify/webhook, idempotency, refunds. Live Paystack requires merchant keys |
| 8 | Order management | ✅ | Customer history/details/cancel requests/invoice; admin transitions, notes, reasons, refunds |
| 9 | Inventory | ✅ | Reserved/available stock, atomic reservation, movements, batches, low-stock alerts |
| 10 | Shipping & delivery | ✅ | Zones/rates server-side, Ghana regions, digital address, tracking, assignment |
| 11 | AI chatbot | 🟡 | Tool-calling assistant with DB-grounded tools, fallback, rate limits, escalation. Live AI requires key |
| 12 | Admin dashboard | ✅ | Real DB metrics, analytics, products, categories, orders, inventory, customers, payments, promotions, reviews, support, settings, audit |
| 13 | Promotions | ✅ | Coupons, eligibility, limits, expiry, server-side validation |
| 14 | Reviews | ✅ | Verified purchase, moderation, duplicate prevention, sanitisation |
| 15 | Notifications | 🟡 | In-app + email outbox, dedupe keys, failure tracking. SMTP requires credentials |
| 16 | SEO & performance | ✅ | SSR/metadata, sitemap, robots, JSON-LD, image optimisation, pagination, indexes |
| 17 | Security | ✅ | Validation, RBAC, CSRF/origin checks, headers, rate limits, bcrypt, HMAC webhooks, audit |
| 18 | Testing & QA | 🟡 | 43 Vitest unit tests and 17 Playwright E2E tests pass against a production build. Live integration and concurrency QA still manual |
| 19 | Deployment | 🟡 | Deployment guide, Docker Compose, `/api/health`, env template. Actual deployment requires owner accounts and secrets |
| 20 | Final acceptance | 🟡 | `typecheck`, `lint`, unit tests and production build pass. External live-payment/AI/email verification and manual QA matrix pending |

**Completion tracker:** see `docs/KNOWN_LIMITATIONS.md` for the authoritative list of what is
not production-verified.

## Verification log

| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | ✅ passed |
| Lint | `npm run lint` | ✅ passed |
| Unit tests | `npm test` | ✅ 43 tests, 4 files |
| Production build | `npm run build` | ✅ passed (clean rebuild after Tailwind v4 and image-loading fixes) |
| Database | `pg_isready -h localhost -p 5433` | ✅ accepting connections |
| Tailwind v4 | `npm run build` + generated CSS inspection | ✅ CSS-first `@import "tailwindcss"`, `@theme` tokens, `bg-linear-*` utilities compiled |
| E2E | `PLAYWRIGHT_BASE_URL=http://localhost:3000 npm run test:e2e` | ✅ 17/17 passed against `next start` production build |

## Remaining work before a production claim

1. Configure and live-test Paystack (init, verify, webhook replay, amount mismatch).
2. Configure SMTP and deliver a real verification/order email.
3. Configure OpenAI and verify tool calling, ownership checks and rate limits.
4. Move rate limiting to Redis if running more than one app instance.
5. Add HSTS at the edge / tighten CSP; complete a penetration and accessibility audit.
6. Replace demo seed accounts and set the real VAT/tax configuration.
7. Run the manual QA matrix in `docs/TESTING_STRATEGY.md`.
8. Add a CI pipeline and committed migration/deploy process.

---

## Delivery sequence

1. Foundation + docs
2. Schema + seed
3. Auth + RBAC
4. Catalog + cart
5. Checkout + payments + orders
6. Inventory + fulfilment
7. Admin
8. Chatbot + notifications
9. Tests + hardening
10. Deployment handover

## Definition of done (per phase)

- Server-side validation for every mutation.
- Authorization enforced on the server.
- Errors surfaced to the user, logged on the server.
- Relevant automated tests passing.
- Documentation and tracker updated.
- No fabricated business data or dead controls.
