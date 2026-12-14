# Deployment Guide

> Target: Vercel (or any Node.js 20+ host) + managed PostgreSQL. The repository is
> deployment-ready in code, but live payment, email and AI integrations require merchant
> credentials before launch.

## 1. Prerequisites

- Node.js 20 or newer
- PostgreSQL 16+ (the local development cluster here uses PostgreSQL 18 on port 5433)
- A Paystack account (test and live keys)
- An SMTP provider with a verified sending domain
- Optional: an OpenAI API key for the model-backed assistant
- Optional: Redis for multi-instance rate limiting

## 2. Environment variables

Copy `.env.example` and set real values. Never commit the result.

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Pooled connection string in production |
| `DIRECT_URL` | recommended | Direct connection for migrations if the pooler cannot run DDL |
| `AUTH_SECRET` | yes | ≥ 32 random bytes, e.g. `openssl rand -base64 48` |
| `NEXT_PUBLIC_APP_URL` | yes | Public HTTPS origin, no trailing slash |
| `SESSION_COOKIE_NAME` | no | Defaults to `melos_session` |
| `SESSION_TTL_HOURS` | no | Defaults to 720 |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | for email | Without these, notifications are recorded as `FAILED` (honest, not silent) |
| `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY` | for payments | Server secret never reaches the browser |
| `PAYSTACK_WEBHOOK_SECRET` | optional | Falls back to the secret key for HMAC verification |
| `PAYSTACK_CALLBACK_URL` | yes for payments | Must be `https://your-domain/checkout/callback` |
| `OPENAI_API_KEY` | optional | Blank uses the deterministic DB-grounded fallback |
| `OPENAI_MODEL` | no | Defaults to `gpt-4o-mini` |
| `HEALTH_CHECK_TOKEN` | optional | If set, `/api/health` requires `x-health-token` |
| `LOG_LEVEL` | no | `debug`, `info`, `warn`, `error` |

The environment schema (`src/lib/env.ts`) fails fast at startup if `DATABASE_URL` or
`AUTH_SECRET` is missing.

## 3. Database

```bash
npm ci
npm run db:generate
npm run db:migrate:deploy
```

Seed only non-production environments, or run the seed once and then replace demo accounts:

```bash
npm run db:seed
```

The seed refuses to run with `NODE_ENV=production`. Create the first real administrator,
then remove or rotate all demo accounts. See [`DEMO_LOGINS.md`](./DEMO_LOGINS.md) for the development-only demo account list (kept out of the login/register UI).

Recommended production settings:

- Automated daily backups with point-in-time recovery.
- TLS-required connections.
- Least-privilege database role for the app; a separate migration role for DDL.
- Connection pooling (PgBouncer or the host's pooler) with a sensible limit.

## 4. Build and run

```bash
npm run build
npm run start
```

`npm run build` runs `prisma contract emit` first. The app is stateless; sessions, carts and
orders live in PostgreSQL.

On Vercel:

1. Import the repository and set the environment variables for Production/Preview.
2. Set the build command to `npm run build`.
3. Run `npm run db:migrate:deploy` in a release step or CI job before promoting.
4. Add the production domain to `NEXT_PUBLIC_APP_URL`.

## 5. Paystack

1. Add the public and secret keys.
2. Register the webhook URL: `https://your-domain/api/webhooks/paystack`.
3. Ensure the webhook secret matches `PAYSTACK_WEBHOOK_SECRET` (or the secret key if unset).
4. Set the callback URL to `https://your-domain/checkout/callback`.
5. Perform a real sandbox payment and confirm:
   - amount equals the server-computed order total in pesewas;
   - the order becomes `PAID` only after verification;
   - replaying the webhook does not double-settle.
6. Refunds: the application records and approves refunds, but the actual Paystack refund
   transfer is an operational step in the Paystack dashboard or API. Document who performs
   it and reconcile against `Refund` records.

## 6. Email

- Verify the sending domain (SPF, DKIM, DMARC).
- Set `EMAIL_FROM` to a monitored address.
- Without SMTP configuration, the notification outbox records failures with the error reason.
  Do not describe email as working until a real message is delivered.

## 7. AI assistant

- Set `OPENAI_API_KEY` to enable model-backed answers.
- Without a key the assistant uses deterministic, database-grounded tools and is clearly
  fallback-driven.
- Keep `AI_MAX_REQUESTS_PER_HOUR` conservative.
- The model can only call allow-listed tools with ownership checks; it cannot run SQL.

## 8. Reverse proxy / edge

- Terminate TLS at the proxy or platform.
- Add HSTS at the edge (`Strict-Transport-Security`), which is intentionally not set in app
  code for local HTTP development.
- Keep `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`,
  `Permissions-Policy` and the CSP from `next.config.ts`.
- Tighten CSP with nonces when practical; the current policy allows `'unsafe-inline'` and
  `'unsafe-eval'` for the Next.js runtime and Paystack script.
- Replace the in-memory rate limiter with a shared Redis store if running more than one
  instance.

## 9. Health and monitoring

- `GET /api/health` returns `200` with `database: "up"` or `503` with `database: "down"`.
- If `HEALTH_CHECK_TOKEN` is set, send `x-health-token`.
- Ship logs to a central provider; alert on 5xx rate, webhook failures, payment mismatches
  and notification failures.
- Monitor database size, slow queries and connection saturation.

## 10. Post-deploy checklist

- [ ] Migrations applied and backups verified.
- [ ] Demo users removed or rotated; real admin created.
- [ ] `AUTH_SECRET`, Paystack and SMTP credentials rotated for production.
- [ ] Paystack live payment + webhook replay tested.
- [ ] Real transactional email delivered.
- [ ] Health check wired to the platform monitor.
- [ ] HSTS enabled at the edge.
- [ ] Redis-backed rate limiting configured (if multi-instance).
- [ ] `npm run verify`, `npm run build` and the E2E suite pass against production-like data.
- [ ] Accessibility and penetration tests completed.
