# Security Review (evidence-based)

**Date:** 2026-12-21  
**Scope:** Code-level review of auth, checkout/payments, API routes, admin actions, config. No live penetration test.

## Controls observed

- **Auth:** bcrypt password hashing (`lib/auth/password.ts`), DB sessions with hashed token cookie (`lib/auth/session.ts`), email verification/reset tokens hashed (`lib/auth/tokens.ts`).
- **Authorization:** server-side RBAC permission checks (`requirePermission`/`requireStaffPage`), not UI-only.
- **Input validation:** Zod schemas for API payloads and admin actions.
- **CSRF defense-in-depth:** SameSite=Lax session cookie + same-origin checks on most mutating endpoints.
- **Rate limiting:** fixed-window in-memory limiter on sensitive routes (login/register/forgot/reset/checkout/cart/chatbot/contact/newsletter/reviews etc.).
- **Payments:** Paystack webhook HMAC SHA512 verification, server-side verification, amount/currency validation, idempotent settlement, no "paid" on redirect alone.
- **Data safety:** parameterized Prisma queries; no raw SQL with untrusted string interpolation except controlled internal values in a few transactional SQL statements.
- **Secrets/config:** env validated; `.env.example` has no real secrets; `.env` gitignored.
- **Headers:** CSP/security headers set in `next.config.ts`.

## Findings & disposition

| Severity | Finding                                                                                  | Status    | Notes                                                                                                      |
| -------- | ---------------------------------------------------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------- |
| Critical | Payment amount/currency mismatch did not consistently fail/clear order reservation state | **Fixed** | `src/lib/orders.ts` now marks payment/order failed, records history, releases reservation on mismatch.     |
| Critical | Cancelling a paid order auto-marked payment refunded without refund workflow             | **Fixed** | `src/lib/orders.ts` keeps captured payments as SUCCEEDED on cancellation; refunds remain explicit.         |
| High     | Admin upload route lacked same-origin/rate-limit checks                                  | **Fixed** | Added `assertSameOrigin()` + rate limit + existing permission check.                                       |
| High     | Origin checks brittle/duplicated across proxy/local cases                                | **Fixed** | Centralized normalized origin validation using trusted `appUrl`; aligned API helper.                       |
| High     | Review edit endpoint lacked rate limit and could bypass moderation                       | **Fixed** | Added rate limit; edited reviews return to `PENDING` with moderation note cleared + audit log.             |
| Medium   | In-memory rate limiting not shared across instances                                      | Open      | Use Redis/shared store for multi-instance production.                                                      |
| Medium   | CSP includes `unsafe-inline`/`unsafe-eval`                                               | Open      | Required by current setup; tighten with nonce-based CSP when feasible.                                     |
| Medium   | No CSRF token system (Origin+SameSite only)                                              | Open      | Acceptable baseline for same-site JSON APIs; consider tokens for form-only flows if threat model requires. |
| Low      | Health endpoint is public unless token configured                                        | Open      | Configure `HEALTH_CHECK_TOKEN` in production if needed.                                                    |
| Low      | Dev-only verification/reset URL exposure when SMTP unconfigured and non-production       | Accepted  | Guarded by non-production + SMTP-unconfigured checks; never in production.                                 |

## Residual risk / required before production

- Configure real secrets and verified domain/sender.
- Run Paystack sandbox end-to-end (init, callback verify, webhook replay/idempotency, refund workflow).
- Enable HTTPS, secure cookies in production, trusted `APP_URL`.
- Consider distributed rate limiting/WAF, log monitoring, backup/restore drills.
- Perform manual authorization testing (IDOR) across account/admin endpoints.

## Statement

No claim of “zero vulnerabilities.” This review documents observed controls, fixes applied, and remaining risks.
