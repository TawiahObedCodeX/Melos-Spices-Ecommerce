# Database Design

> Source of truth: `prisma/schema.prisma`. Migration: `prisma/migrations/20261203113614_init`.

## 1. Conventions

| Convention | Rule |
|---|---|
| Primary keys | `cuid()` strings |
| Money | `Decimal(12,2)`; GHS integer pesewas only at the Paystack boundary |
| Timestamps | `createdAt`, `updatedAt`, `deletedAt` where soft delete is meaningful |
| Enums | Prisma enums for status fields — no free-text statuses |
| Indices | On every foreign key and on fields used by listing filters |
| Transactions | `$transaction` for multi-table writes (orders, stock, settlement, refunds) |
| Audit | `AuditLog` for privileged actions; `OrderStatusHistory` for order transitions |

## 2. Domains

### Identity & access
- `User` — email (unique), bcrypt hash, name, phone, status, verified timestamp, role FK.
- `Role` + `Permission` + `RolePermission` — role-based access. Roles: SUPER_ADMIN, ADMIN, INVENTORY_MANAGER, ORDER_MANAGER, CUSTOMER_SUPPORT, CUSTOMER. 27 permission keys.
- `CustomerProfile`, `Address` — marketing opt-in, DOB, reusable shipping addresses with Ghana region, GPS digital address, landmark, delivery instructions.
- `Session` — DB-backed sessions keyed by `tokenHash` with `expiresAt`, `revokedAt`, `lastSeenAt`, IP and user agent.
- `EmailVerificationToken`, `PasswordResetToken` — hashed single-use tokens with expiry.

### Catalogue
- `ProductCategory` — tree (`parentId`), position, active, soft delete.
- `Product` — slug/SKU unique, description, ingredients, origin, `basePrice`, compare-at, status, flags, SEO, denormalised `ratingAverage`/`ratingCount`/`soldCount`.
- `ProductImage`, `ProductVariant`, `ProductTag` — images with position/primary, variants with unique SKU and price, many-to-many tags.
- `ProductReview` — rating, body, status, `isVerifiedPurchase`, unique `orderItemId` to prevent duplicate reviews.

### Cart & promotions
- `Cart` / `CartItem` — one DB cart per user; guests use an HMAC-signed cookie resolved into the same DTO shape.
- `Wishlist` / `WishlistItem` — one per user, unique product.
- `Coupon` — type (PERCENTAGE/FIXED), scope (ORDER/PRODUCT/CATEGORY), min order, cap, date window, usage/per-user limits, optional product/category scope.
- `CouponUsage`, `Promotion` — recorded redemptions and merchandising campaigns.

### Orders & fulfilment
- `Order` — order number, status, payment status, monetary snapshot (subtotal, discount, shipping, tax, grand total), customer snapshot, coupon/shipping FKs, paid/delivered/cancelled timestamps.
- `OrderItem` — product/variant FKs plus immutable name/SKU/price snapshot and image.
- `OrderStatusHistory`, `DeliveryAddress`, `Shipment`, `Payment`, `Refund` — full lifecycle, address snapshot, tracking, payment attempts with reference uniqueness, refund ledger with requested/processed actors.

### Inventory
- `Inventory` — one row per variant: on-hand `quantity`, `reserved`, `lowStockThreshold`, batch and expiry.
- `InventoryTransaction` — append-only movements with type (RESTOCK/ADJUSTMENT/RETURN/ORDER_RESERVE/ORDER_DEDUCT/ORDER_RELEASE), quantity, note, order and actor.

### Service & operations
- `SupportConversation` / `SupportMessage` — customer threads with order link, assignee, internal notes, status/priority.
- `ChatbotConversation` / `ChatbotMessage` — assistant transcripts, tool name/payload, escalation to support ticket.
- `Notification` — multi-channel outbox with dedupe key, status, attempts, sent/read/error.
- `AuditLog`, `StoreSettings`, `NewsletterSubscriber`, `ContactMessage`.
- `ShippingZone` (regions/countries arrays), `ShippingMethod` (price, window, pickup flag), `TaxConfiguration` (rate, inclusive flag).

## 3. Critical invariants

1. `Order.paymentStatus = SUCCEEDED` only after server-side Paystack verification or an explicitly recorded manual settlement; webhook and verify share idempotent `settlePayment`.
2. Stock reservation and deduction happen in a transaction; `available = quantity - reserved`. Customer cancellation releases reservations.
3. Coupon usage is checked server-side against dates, limits, scope and per-user/order usage records.
4. Order totals are snapshotted; later catalogue price changes never mutate past orders.
5. Admin status transitions are validated by `canTransition(from,to)`; cancellation requires a reason.
6. Refund amount cannot exceed the order total or remaining outstanding refund balance.
7. Reviews require a verified purchase (`orderItemId`) to carry the verified flag; only approved reviews feed `ratingAverage`.
8. All privileged mutations write `AuditLog` entries.

## 4. Seeded data (`prisma/seed.ts`)

27 permissions and 6 roles with permission mappings; 6 users; 7 categories; 18 products with variants, images, inventory batches; shipping zones/methods; tax config (0%); store settings; 2 coupons; 2 promotions; 2 demo orders with payments, status history and shipment; approved verified review; support and chatbot conversations; newsletter subscriber. Demo credentials are development-only and refuse to seed into production.

## 5. Migrations

```bash
npm run db:generate
npm run db:migrate          # development
npm run db:migrate:deploy   # production
npm run db:seed
```

Prisma schema is the only place to change structure; never mutate production tables ad hoc.
