# Known Limitations

This file is the authoritative list of what is **implemented in code but not live-verified**,
what is intentionally out of scope, and what must be completed before calling the platform
production-ready.

## 1. External integrations not live-verified

| Integration | Status | What is missing |
|---|---|---|
| Paystack payments | Code complete; not live-tested | `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY`, callback URL, registered webhook, a sandbox/live transaction |
| Paystack refunds | Ledger only | The application records refund requests/decisions; the actual refund transfer is performed manually in Paystack |
| SMTP email | Code complete; not live-tested | Real SMTP host/user/password and a verified sending domain. Unconfigured SMTP records `FAILED` notifications honestly |
| OpenAI assistant | Code complete; fallback active | `OPENAI_API_KEY`. Without it, deterministic DB-grounded answers are used |
| Object storage | Not implemented | Product images are URLs/local files; there is no upload UI or S3 adapter wired up |

## 2. Architecture and operations

- **Rate limiting is in-memory.** It is correct for one instance and local development, but
  buckets are per process. Multi-instance production requires Redis or a platform limiter.
- **Session rotation on privilege change** is not implemented. Sessions are created on login,
  are revocable, and password reset revokes existing sessions.
- **CSP allows `'unsafe-inline'` and `'unsafe-eval'`** for the Next.js runtime and Paystack
  script. A nonce-based policy is recommended before a strict security review.
- **HSTS is not set in app code.** It must be configured at the edge/proxy.
- **No centralised log shipping or alerting** is configured; logs go to stdout.
- **No CI pipeline** is committed. The commands are documented in
  `docs/TESTING_STRATEGY.md`.
- **No load, soak or concurrency test suite.** Atomic stock reservation is implemented, but a
  multi-worker checkout race has not been load-tested.

## 3. Catalogue and admin

- **No image upload UI.** Admin product forms accept image URLs; local images are seeded.
- **The admin product form edits the default variant** and core product fields. Additional
  variants can be managed through the database/Prisma Studio until a variant editor is added.
- **International shipping** is represented in seed configuration but should not be enabled
  until rates and duties are approved.
- **Tax defaults to 0%.** The merchant must set the real VAT rate and registration status.
- **Ghana Post GPS** is a free-text field; there is no licensed live lookup.
- **Demo seed data** (users, orders, reviews) exists for local evaluation. It must be removed
  or replaced in production.

## 4. Testing gaps

- Unit tests cover pure logic only (money, coupons, signed carts, validation, permissions,
  transitions).
- E2E tests cover storefront, auth and public APIs. They do **not** place paid orders or
  mutate admin data.
- Live payment, webhook replay, SMTP delivery, OpenAI tool calling and refund execution are
  manual QA items.
- Browser coverage is Chromium only; no accessibility audit or penetration test has been run.
- E2E requires a running PostgreSQL with seed data. Playwright builds and starts the
  production server on port 3000, or targets an existing production deployment via
  `PLAYWRIGHT_BASE_URL`. It must not run against `next dev` sharing the same `.next` directory.

## 5. Environment-specific notes

- The workspace is **not a Git repository**; nothing has been committed.
- Docker Desktop would not start in this environment. A local isolated PostgreSQL 18 cluster
  at `.pgdata` on port **5433** is used instead. `docker-compose.yml` targets port 5432.
- `.env` (development) is git-ignored. `.env.example` contains no real secrets.
- Demo credentials are development-only and documented in [`DEMO_LOGINS.md`](./DEMO_LOGINS.md) (not shown on login/register pages).

## 6. What "done" means here

The application is a complete, coherent implementation of the requested commerce flows with
real database reads/writes, server-side authorization and pricing, and honest failure states.
It is **not** claimed to be production-ready until the external integrations in section 1 are
configured and verified, the operational gaps in section 2 are addressed, and the manual QA
matrix in `docs/TESTING_STRATEGY.md` has been completed.
