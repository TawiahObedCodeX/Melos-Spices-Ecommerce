# API Documentation

All JSON endpoints live under `/api`. Requests and responses use `application/json` unless
stated otherwise. Errors follow the shape:

```json
{ "error": "Short message", "code": "ERROR_CODE", "details": { "field": ["message"] } }
```

Every mutating endpoint except the Paystack webhook requires a matching
`Origin`/`Sec-Fetch-Site` (same origin) in addition to session cookies. Most endpoints are
rate-limited; 429 responses include `Retry-After`.

## 1. Authentication

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/api/auth/register` | `{ name, email, phone?, password }` | Creates `PENDING_VERIFICATION` user, issues verification token, signs session cookie |
| POST | `/api/auth/verify-email` | `{ token }` | Single-use hashed token, sets `emailVerifiedAt` |
| POST | `/api/auth/resend-verification` | `{ email? }` | Always generic response; no user enumeration |
| POST | `/api/auth/login` | `{ email, password }` | Creates DB session; 429 after repeated failures |
| POST | `/api/auth/logout` | — | Revokes current session |
| POST | `/api/auth/forgot-password` | `{ email }` | Always generic response |
| POST | `/api/auth/reset-password` | `{ token, password }` | Invalidates used token and existing sessions |

## 2. Catalogue & storefront

| Method | Path | Query / body | Notes |
|---|---|---|---|
| GET | `/api/shipping` | `region`, `method?` | Active methods for a Ghana region; computed with server prices |
| POST | `/api/contact` | `{ name, email, subject, message }` | Stores message, sends mail if SMTP configured, always records the message |
| POST | `/api/newsletter` | `{ email }` | Idempotent subscribe |

## 3. Cart & wishlist

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/api/cart` | — | Resolves guest HMAC cookie or DB cart; server-repriced from live catalogue |
| POST | `/api/cart` | `{ variantId, quantity }` | Validates stock; quantity `0` removes item |
| DELETE | `/api/cart` | — | Clears cart |
| GET | `/api/wishlist` | — | Requires login |
| POST | `/api/wishlist` | `{ productId, variantId? }` | Toggle/add; returns current state |

## 4. Checkout, payments, orders

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/api/checkout/quote` | `{ items, region, shippingMethodId, couponCode? }` | Server-authoritative totals, tax, delivery, discount. Never trusts client prices |
| POST | `/api/checkout` | `{ items, address, shippingMethodId, paymentMethod, couponCode?, notes? }` | Requires verified email; creates order with stock reservation; returns `orderNumber`, `reference`, `authorizationUrl` for Paystack or a COD success state |
| POST | `/api/payments/paystack/verify` | `{ reference }` | Verifies with Paystack and settles idempotently. Only the order owner may verify |
| POST | `/api/webhooks/paystack` | Raw JSON + `x-paystack-signature` | HMAC SHA-512 verification; idempotent; ignores unrelated events |

Payment state machine: `PENDING → (PROCESSING) → SUCCEEDED | FAILED | ABANDONED`.
An order becomes `PAID` only through `settlePayment`, never through a browser redirect.

## 5. Account

| Method | Path | Body | Notes |
|---|---|---|---|
| PATCH | `/api/account/profile` | `{ name, phone?, marketingOptIn? }` | Email changes require support |
| PUT | `/api/account/profile` | `{ currentPassword, newPassword }` | Verifies current password |
| POST/PATCH/DELETE | `/api/account/addresses` | Address fields / `{ id, ...fields }` / `{ id }` | Soft deletes; one default per user |
| POST | `/api/account/support` | `{ subject?, message, orderId?, conversationId? }` | Opens thread or appends customer reply |
| POST | `/api/account/notifications/read` | `{ id? }` | Marks one or all in-app notices read |
| POST | `/api/reviews` | `{ productId, rating, title?, body? }` | Requires verified purchase; pending moderation |
| PATCH | `/api/reviews` | `{ id, rating?, title?, body? }` | Owner-only edit while pending |
| POST | `/api/orders/[id]/cancel` | `{ reason }` | Owner-only; allowed until `PACKED`; releases reservation |

## 6. AI assistant

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/api/chatbot` | `{ message, conversationId?, visitorId? }` | Rate-limited per IP and per user/session. Uses allow-listed DB tools with ownership checks; deterministic DB-grounded fallback when no API key; can escalate to a support ticket |

The model never receives raw credentials or arbitrary SQL. Tool responses are built from
Prisma queries and scoped to the authenticated user where relevant.

## 7. Admin

Admin pages use Next.js server actions (`src/app/admin/actions.ts`) guarded by
`requirePermission(...)` rather than public JSON endpoints. Each action validates form input
with Zod, performs the DB write and records an `AuditLog` entry:

- Orders: status transitions, cancellation reasons, shipment assignment, refund logging and status changes.
- Catalogue: product create/update/archive, category save, inventory adjustments.
- Marketing: coupon save/toggle, review moderation.
- Service: support replies (including internal notes).
- Configuration: store settings, shipping methods.
- People: staff creation, role and status changes.

Admin pages are guarded by `requireStaffPage(permission)` and return 404/redirect for
unauthorised users. No admin metric is hard-coded.

## 8. Webhooks and idempotency

`settlePayment(reference, verification)` is the single settlement path used by both the
webhook and browser verification. Replayed webhook events return `alreadyProcessed: true`
and do not double-count revenue, double-deduct stock, or duplicate notifications.
