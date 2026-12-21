# Technical Debt Register

## Open (prioritized)

1. **Distributed rate limiting (Medium).** `src/lib/security/rate-limit.ts` is in-memory. Needed for multi-instance deployments.
2. **CSP hardening (Medium).** `next.config.ts` allows `'unsafe-inline'`/`'unsafe-eval'`; migrate to nonce-based CSP where compatible.
3. **Payment/refund integration tests (High).** Add automated tests for Paystack verify/webhook idempotency, amount/currency mismatch, cancellation/refund state machine.
4. **Order/inventory concurrency tests (High).** Add integration tests for concurrent checkout reservation and release/deduction paths.
5. **Admin actions modularization (Low/Medium).** `src/app/admin/actions.ts` is large; split by domain when touching related areas (avoid big-bang refactor).
6. **Review rating utility duplication (Low).** `refreshOrderRating()` exists but moderation updates rating inline; consolidate when next touching reviews.
7. **Prisma 8 RC/contract stack (High, operational).** Mixed `@prisma/*` RC/ORM packages require compatibility checks before any upgrade.
8. **Observability (Medium).** Add structured request IDs/correlation in API responses/logs consistently and monitoring/alerting in deployment.

## Fixed in this pass

- Payment mismatch/currency mismatch state handling and reservation cleanup.
- Cancellation no longer marks captured payments as refunded.
- Origin validation hardened/normalized.
- Admin upload origin/rate-limit protection.
- Review edit rate limit + re-moderation.
- Lint warnings in test scripts.
