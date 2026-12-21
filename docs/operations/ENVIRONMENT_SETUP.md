# Environment Setup

## Principles

- Configure via environment variables; never commit real secrets.
- `.env.example` is the template. Copy to `.env` for local dev.
- `src/lib/env.ts` validates required vars at startup.

## Local development (no domain required)

1. `cp .env.example .env` (or create `.env` locally).
2. Set at minimum:
   - `DATABASE_URL` (Postgres)
   - `AUTH_SECRET` (32+ chars)
   - `NEXT_PUBLIC_APP_URL=http://localhost:3000`
3. Optional integrations (leave blank to use safe local behavior where supported):
   - SMTP: blank => email send is recorded/logged as not configured in dev flows.
   - Paystack: blank => online payment unavailable; COD may be used if enabled.
   - OpenAI: blank => chatbot uses deterministic DB-grounded fallback.

## Production requirements (before go-live)

- `NEXT_PUBLIC_APP_URL=https://<real-domain>`
- Strong `AUTH_SECRET`
- Production `DATABASE_URL` (+ `DIRECT_URL` if used by tooling)
- Verified SMTP sender/domain credentials
- Paystack live keys + webhook secret + callback URL
- `HEALTH_CHECK_TOKEN` (recommended)
- `NODE_ENV=production`

## Important notes

- Do not use local/dev secrets in production.
- Do not point tests/migrations at production DB.
- For Paystack webhooks, configure the deployed HTTPS URL only after domain/TLS are ready.
- If running behind a proxy, ensure forwarded host/proto headers are set correctly.
