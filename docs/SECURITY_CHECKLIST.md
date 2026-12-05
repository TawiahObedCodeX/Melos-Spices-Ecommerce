# Security Checklist

Status is honest: items marked ⚠️ are implemented in code but require production
configuration or a shared store before they hold across multiple instances.

## 1. Authentication & sessions

- ✅ Passwords hashed with `bcryptjs`; never logged or returned.
- ✅ Minimum password strength enforced with Zod; reset tokens are random and hashed at rest.
- ✅ Email verification required before checkout; single-use tokens with expiry.
- ✅ DB-backed sessions with hashed token in the database; cookie stores only the raw token.
- ✅ Cookie: `httpOnly`, `SameSite=Lax`, `Secure` in production, explicit expiry.
- ✅ All sessions revocable; password reset revokes existing sessions.
- ✅ Generic responses for login, register, forgot password and resend verification — no user enumeration.
- ⚠️ Session fixation protection: a new session is created on login; rotation on privilege change is not yet implemented.

## 2. Authorisation

- ✅ 27 granular permissions mapped to 6 roles in the database.
- ✅ Server-enforced guards: `requireUser`, `requireApiUser`, `requirePermission`, `requireStaffPage`.
- ✅ Every admin server action checks its own permission; hiding a nav item is not the only guard.
- ✅ Customer ownership checked on orders, addresses, reviews, support threads and payment verification.
- ✅ Chatbot tools are allow-listed and apply ownership filters to DB results.
- ✅ Admin pages redirect unauthorised users; API calls return 401/403 with no data.

## 3. Input & output

- ✅ All request bodies parsed through Zod schemas; unknown keys rejected or ignored explicitly.
- ✅ Server repricing for cart, quote and checkout; client-supplied prices are never trusted.
- ✅ HTML escaped in email templates; user-supplied text rendered by React's escaping.
- ✅ URL fields validated; no user-supplied redirect targets outside `/admin` for admin actions.
- ✅ Quantity, stock and refund bounds validated server-side.

## 4. Payments

- ✅ Paystack initialisation server-side with integer pesewas.
- ✅ Server-side verification before marking any payment/order paid.
- ✅ Webhook HMAC SHA-512 signature verification with raw body.
- ✅ Idempotent settlement shared by webhook and callback verify; replay is harmless.
- ✅ Payment reference unique; amounts compared against the order total.
- ⚠️ Live credentials and a real Paystack webhook URL are required before production use.
- ⚠️ Actual Paystack refund execution is a manual operational step; the system records the request/decision only.

## 5. Transport & headers

- ✅ `helmet`-style headers in `next.config.ts`: X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, CSP, no `X-Powered-By`.
- ✅ HTTPS assumed in production; `Secure` cookie flag enabled when `NODE_ENV=production`.
- ✅ `/api/*` responses marked `no-store`.
- ✅ Same-origin check (`Origin` vs host/app URL) on all cookie-authenticated mutations.
- ⚠️ CSP currently allows `'unsafe-inline'` and `'unsafe-eval'` for Next.js runtime and Paystack script; tightening requires nonce-based CSP.
- ⚠️ `upgrade-insecure-requests` is present but HSTS must be set at the edge/proxy.

## 6. Rate limiting & abuse

- ✅ Fixed-window in-memory limiter on auth, signup, reset, contact, newsletter, cart, checkout, quote, reviews, support, chatbot and payment verify.
- ✅ Chatbot limits per IP and per conversation/user; escalation is explicit.
- ⚠️ In-memory buckets are per process. A shared Redis store is required for multi-instance production rate limiting.

## 7. Data integrity

- ✅ Money stored as `Decimal(12,2)`; no floating-point arithmetic in persisted totals.
- ✅ Stock reservation, deduction and release in database transactions.
- ✅ Order totals snapshotted on the order; historical orders survive price changes.
- ✅ Refund ledger prevents exceeding the outstanding balance.
- ✅ Order status transitions constrained by an allow-list.
- ✅ Soft deletes for users, products, categories, addresses and reviews.

## 8. Observability & audit

- ✅ `AuditLog` records privileged actions with actor, entity, IP/user-agent and metadata.
- ✅ `OrderStatusHistory` records every order transition with actor and note.
- ✅ Failures logged server-side via the logger; no secrets in logs.
- ✅ Email outbox records `FAILED` with the reason instead of pretending delivery.
- ⚠️ Centralised log shipping/alerting is a deployment concern, not yet configured.

## 9. Secrets

- ✅ `.env.example` contains no real credentials; `.env` is git-ignored.
- ✅ Env schema validates at startup and fails fast on missing `DATABASE_URL`/`AUTH_SECRET`.
- ✅ API keys read only in server-only modules; never sent to the browser.
- ⚠️ Rotate `AUTH_SECRET`, Paystack keys and SMTP credentials when deploying real infrastructure.

## 10. Production gates before go-live

1. Replace demo seed users and force a password change.
2. Configure Paystack live keys and register the webhook URL.
3. Configure SMTP with a verified domain and sender.
4. Move rate limiting to Redis for multiple instances.
5. Add HSTS at the edge, review CSP and remove `'unsafe-eval'` if possible.
6. Run `npm run verify`, `npm run build` and the E2E suite against the production-like database.
7. Complete a penetration test and an accessibility audit.
