# Testing Strategy

## 1. Test pyramid

| Layer | Tool | Location | What it proves |
|---|---|---|---|
| Unit | Vitest 3 | `src/**/*.test.ts` | Pure logic: money, coupons, tax, signed guest carts, validation schemas, RBAC permissions, order transitions |
| API/E2E smoke | Playwright 1.65 | `tests/e2e/api.spec.ts` | Public JSON endpoints, validation failures, chatbot fallback, empty guest cart |
| Browser E2E | Playwright | `tests/e2e/storefront.spec.ts`, `auth.spec.ts` | Real SSR pages, guest cart round-trip, login, server-enforced admin access |
| Manual QA | Checklist below | — | Live integrations and operations that cannot be automated without credentials |

## 2. Commands

```bash
npm run typecheck      # TypeScript strict, no emit
npm run lint           # ESLint 9 flat config
npm test               # Vitest unit suite (43 tests)
npm run verify         # typecheck + lint + unit tests
npm run test:e2e       # Playwright (builds and starts a production server unless PLAYWRIGHT_BASE_URL is set)
```

Playwright accepts `PLAYWRIGHT_BASE_URL` to target an already-running deployment. Without it,
the config runs `npm run build && npm start` so tests always exercise production output. Do not
run `next dev` against the same `.next` directory while `next start` is serving it; the dev
compiler rewrites build artifacts and causes static assets and image optimisation to fail.
Demo accounts can be overridden with `E2E_CUSTOMER_EMAIL`, `E2E_CUSTOMER_PASSWORD`,
`E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD`.

Last verified run: **17 E2E tests passed** against a production build on
`http://localhost:3000`.

## 3. Unit coverage

- `src/lib/money.test.ts` — decimal rounding, addition without float drift, pesewa
  conversion, min/clamp, percentage/fixed discounts, 100% cap, max cap, minimum order,
  negative guards, exclusive and inclusive tax.
- `src/lib/cart-cookie-core.test.ts` — HMAC round-trip, tampered payload, wrong secret,
  malformed/unsigned values, invalid entries, quantity clamping, duplicate merge, 50-line cap.
- `src/lib/auth/permissions.test.ts` — full admin grant, zero customer permissions, role
  scoping, unknown roles, staff detection, duplicate-free role map, order transition
  allow-list, terminal states, customer cancellation window.
- `src/lib/validation/schemas.test.ts` — password rules, email normalisation, Ghana region
  validation, cart quantity coercion, terms acceptance, payment provider allow-list, review
  bounds.

## 4. E2E prerequisites

1. PostgreSQL is running and migrated (`npm run db:migrate:deploy` or `db:migrate`).
2. Seed data exists (`npm run db:seed`) so demo accounts, products and shipping methods are
   present.
3. The app can serve on `http://localhost:3000`. When `PLAYWRIGHT_BASE_URL` is not set,
   Playwright builds and starts a production server automatically; when it is set, Playwright
   targets that already-running production deployment.
4. Playwright browsers are installed (`npx playwright install chromium`).

## 5. Demo accounts (local/dev seed)

Demo role credentials are intentionally **not displayed on the login or registration pages**.  
See [`DEMO_LOGINS.md`](./DEMO_LOGINS.md) for the full list of seeded development accounts (roles, emails, passwords, and access).

Notes:
- Credentials are for local development/testing only and are seeded by `prisma/seed.ts`.
- In production, the seed requires `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` and does not create demo customer/staff accounts.

E2E tests are deliberately non-destructive: they use a fresh browser context per test, add to
a guest cart, read pages/APIs, and only sign in. They do not place paid orders, issue refunds
or mutate catalogue data.

## 6. Manual QA matrix (requires credentials)

| Area | Steps | Expected |
|---|---|---|
| Paystack init | Configure sandbox keys, checkout with Paystack | Redirect to Paystack with server-computed amount in pesewas |
| Paystack verify | Complete a sandbox payment | Order becomes `PAID` only after server verification |
| Webhook replay | Re-send the same `charge.success` event | No double settlement, no double revenue |
| Amount mismatch | Verify a reference whose amount differs | Settlement rejected |
| SMTP | Configure real SMTP | Verification/reset/order emails delivered; outbox status `SENT` |
| OpenAI | Configure `OPENAI_API_KEY` | Tool-calling answers; no arbitrary SQL; ownership checks hold |
| Refunds | Approve a refund in admin | Refund ledger updated; actual Paystack transfer documented as manual |
| Multi-instance | Run two app instances behind a proxy | Confirm shared DB sessions; replace in-memory rate limiter with Redis |
| Concurrency | Two checkouts for the last unit | Exactly one succeeds; the other gets a stock conflict |

## 7. What is not covered by automated tests

- Live Paystack, OpenAI and SMTP calls (no credentials in the repository).
- Load, soak and concurrency tests.
- Browser matrix beyond Chromium.
- Accessibility audit with assistive technology.
- Payment webhook signature tests against real Paystack payloads (logic is exercised
  indirectly; a captured fixture is recommended).
- Multi-instance rate limiting (in-memory by design for now).

## 8. CI recommendation

Run on every pull request:

```bash
npm ci
npm run verify
npx prisma migrate deploy   # against an ephemeral PostgreSQL service
npm run db:seed
npx playwright install --with-deps chromium
npm run test:e2e
```

Keep production credentials out of CI. Use a dedicated test database and seeded fixtures.
