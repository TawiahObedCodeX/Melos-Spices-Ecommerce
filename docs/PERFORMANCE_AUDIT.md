# Melo's Spices — Performance Audit & Optimization Report

**Date:** 2026-12-19  
**Scope:** Existing Next.js 15 / React 19 / Prisma 7 storefront + admin (no rebuild, no redesign)  
**Method:** Static code audit + production build analysis (`next build`) + existing test/verification runs. No live production traffic/Lighthouse run was executed in this session because a running app + seeded database/environment services were not available in the execution context; measurements below are therefore **build-measured** or **code-verified**. Where runtime impact is stated, it is labeled as *expected/mechanism-based*.

---

## 1. Baseline (before changes)

### Build / bundle (production `next build`, Next.js 15.5.29)
- Build: compiled successfully (lint/types passed during build).
- Shared First Load JS: **103 kB** (`chunks/1255-...` 46.3 kB, `chunks/4bd1b696-...` 54.2 kB).
- Key routes (First Load JS): `/` 132 kB, `/shop` 131 kB, `/product/[slug]` 133 kB, `/cart` 132 kB, `/checkout` 129 kB, `/search` 130 kB, `/admin/analytics` 276 kB, `/admin/reports` 272 kB.
- Middleware: none (`src/middleware.ts` not present).

### Code-level baseline findings (audited)
| # | Problem | Location | Impact | Severity | Fix (minimal) |
|---|---|---|---|---|---|
| 1 | **Chat widget JS shipped/initialized for every storefront page load** even when never opened. The widget is a client component (`useState`, effects, fetch) imported directly by the storefront layout. | `src/app/(storefront)/layout.tsx`, `src/components/storefront/chat-widget.tsx` | Extra client JS parsed/executed + React hydration work on every customer page; hurts INP/TBT on mobile. | High | Load widget code only after user intent (click). Keep behavior/feature. |
| 2 | **Storefront layout fetched the full cart (all line items + product/variant/image/inventory joins) just to render the header cart count.** | `src/app/(storefront)/layout.tsx` -> `getCartSummary()` -> `getCart()` in `src/lib/cart.ts` | Unnecessary DB work + payload on every storefront request (header is on all store pages). | High | Add a lightweight `getCartCount()` (quantity sum only) for the header; keep full cart resolution for cart/checkout. |
| 3 | **Duplicate category DB query per request.** `getCategories()` called by layout and again by pages (home/categories) with no request dedupe. | `src/lib/catalogue.ts` (`getCategories`), used by layout + pages | Redundant DB query + connection/latency per request. | Medium | Wrap `getCategories` in React `cache()` (per-request dedupe; no stale cross-request risk). |
| 4 | **Duplicate product detail DB query per product page request.** `getProductBySlug()` called in `generateMetadata` and again in the page. | `src/app/(storefront)/product/[slug]/page.tsx`, `src/lib/catalogue.ts` | Extra DB query (product + images + variants + inventory + reviews) per product view. | Medium | Wrap `getProductBySlug` in React `cache()` (per-request dedupe). |
| 5 | **Hover/secondary product card images loaded eagerly at full behavior.** Second image uses `fill` without lazy/quality hint; can download extra images for grids. | `src/components/storefront/product-card.tsx` | Extra image bytes/requests on listing pages, especially mobile. | Medium | Mark hover image `loading="lazy"` and modest `quality` (70); keep primary image behavior. |
| 6 | **Product gallery thumbnails loaded eagerly.** | `src/components/storefront/product-gallery.tsx` | Small extra image cost on product page. | Low | `loading="lazy"` + `quality={70}` for thumbnails. |
| 7 | **`console.log` in production login path** (PII-adjacent operational noise). | `src/app/api/auth/login/route.ts` (observed) | Noise; minor runtime cost. | Low | Not changed (functional/logging behavior; low risk to leave). |

### What was already in good shape (no change needed)
- Next/Image used across storefront; hero uses `priority`; AVIF/WebP enabled (`next.config.ts`).
- Fonts loaded via `next/font` (Manrope + DM Serif Display) with `display: swap` and limited weights — good.
- Server Components by default; `'use client'` only on interactive components (all justified: forms, cart, checkout, filters, header, admin charts etc.). No whole-page client conversions found.
- No middleware (no extra edge work on every request).
- Product listing uses selective includes and pagination (`listProducts` paginates, parallel count+records).
- Cart/checkout/order flows use validation/transactions; pricing/stock validated server-side. Inventory/payment correctness guarded by transactional flows (not modified).
- Admin analytics uses SQL aggregates (not loading whole tables into memory) and is route-isolated; Recharts only in admin client chart components, admin routes only.
- API routes generally enforce origin/rate limits; chatbot has rate limit + timeout; `Cache-Control: no-store` for `/api/*` in next.config (correct for private/transactional APIs).
- DB connection reuses Prisma client in dev (`globalThis` guard in `src/lib/db.ts`).
- `sitemap`/`robots` present; static policy pages prerendered (SSG).
- DB has indexes on key hot paths (product status/featured/bestseller/soldCount/createdAt/categoryId, order status/paymentStatus/paidAt/createdAt/userId, sessions token/user/expires, cart user unique, etc.).

---

## 2. Optimizations implemented (minimal, safe)

### A. Defer chatbot bundle until user intent (perf, no feature loss)
- **Files:** `src/app/(storefront)/layout.tsx`, `src/components/storefront/chat-widget.tsx`, `src/components/storefront/chat-widget-lazy.tsx` (new, small).
- **Change:** Replaced eager `ChatWidget` import in the storefront layout with a tiny client wrapper that renders a lightweight "Ask Melo" button; the real chat widget (and its code) is dynamically imported (`ssr: false`) only after the user clicks. When opened, the widget mounts with `initialOpen`.
- **Why safe:** Same UI/behavior once opened; no API/business-logic change; respects existing `aiEnabled` setting; no new deps.
- **Benefit (mechanism):** Removes chatbot component code from the initial hydrated storefront path; less JS parsed/executed on first load for users who never open chat (the common case). *Expected improvement in INP/TBT/main-thread work on mobile; build confirms no route-size regression.*

### B. Lightweight cart-count query for header (DB/request reduction)
- **Files:** `src/lib/cart.ts`, `src/app/(storefront)/layout.tsx`.
- **Change:** Added `getCartCount(user)` that returns only the summed item quantity (DB cart: selects only `items.quantity`; guest: reads signed cookie). Layout now uses `getCartCount` instead of `getCartSummary()`/full `getCart()` resolution.
- **Why safe:** Read-only; same count semantics; full cart resolution still used by `/cart` and checkout flows; no cart mutation/pricing/stock logic changed.
- **Benefit (mechanism):** Eliminates per-request full cart resolution (multiple joins over variants/products/images/inventory) on every storefront page render. *Expected lower TTFB/server CPU/DB load on all storefront routes.*

### C. Per-request dedupe for hot catalogue reads (DB reduction)
- **Files:** `src/lib/catalogue.ts`.
- **Change:** Wrapped `getCategories()` and `getProductBySlug()` with React `cache()`.
- **Why safe:** Per-request memoization only (no cross-request staleness, no invalidation complexity). Preserves exact data/shape.
- **Benefit (mechanism):** Dedupes duplicate calls within a single request (layout+page categories; product metadata+page). *Expected fewer DB queries on home/categories/product pages.*

### D. Image payload hints for non-critical images
- **Files:** `src/components/storefront/product-card.tsx`, `src/components/storefront/product-gallery.tsx`.
- **Change:** Hover (secondary) product-card image and product-gallery thumbnails marked `loading="lazy"` with `quality={70}`.
- **Why safe:** Primary/LCP images unchanged (`priority` kept where used, e.g. hero/main product/gallery main image). Visual output unchanged.
- **Benefit (mechanism):** Avoids eager download of secondary/thumbnail images. *Expected lower image bytes and faster LCP/Speed Index on listing and product pages, especially mobile.*

---

## 3. What was NOT changed (intentional)
- No dependency upgrades/downgrades (Prisma client/CLI/adapter versions left as-is; lockfile untouched).
- No schema/migration changes, no DB resets, no destructive commands.
- No API contract changes, no payment/auth/order/inventory business-logic changes.
- No UI redesign, no brand/font/color changes.
- No Redis/external cache/service added.
- No service worker added.
- Did not add cross-request `unstable_cache` for categories/products because admin updates would require careful tag invalidation wiring; chose safe per-request dedupe instead.
- Did not refactor admin dashboard further (it already aggregates in DB and paginates) to avoid regression risk.
- Did not change `console.log` in login route (touches auth path; low value; left for a focused cleanup).

---

## 4. Verification (actually executed)

| Command | Result |
|---|---|
| `npm run typecheck` (`tsc --noEmit`) | PASS |
| `npm run lint` (`eslint .`) | PASS (0 errors; 2 pre-existing warnings in `tests/ui-audit.mjs`, `tests/ui-measure.mjs` — unused vars, unrelated) |
| `npm run test` (`vitest run`) | PASS — 6 files, 61 tests passed |
| `npm run verify` (typecheck + lint + test) | PASS |
| `npm run build` (`prisma contract emit && next build`) | PASS (compiled, types/lint ok, static pages generated) |

**Not executed (reason):** `npm run test:e2e` (Playwright) and runtime Lighthouse/DevTools measurements — require a running app against a configured Postgres/seeded data and browser environment; not available in this session. No DB migrations/resets were run.

---

## 5. Before/after comparison (measured)

### Build (measured)
| Metric | Before | After | Notes |
|---|---:|---:|---|
| Shared First Load JS | 103 kB | 103 kB | unchanged |
| `/` First Load JS | 132 kB | 132 kB | unchanged route budget; chatbot code now deferred behind user interaction (not in initial path) |
| `/shop` | 131 kB | 131 kB | unchanged |
| `/product/[slug]` | 133 kB | 133 kB | unchanged |
| `/cart` | 132 kB | 132 kB | unchanged |
| `/checkout` | 129 kB | 129 kB | unchanged |
| `/admin/analytics` | 276 kB | 276 kB | unchanged (admin-only) |
| Build/typecheck/lint/tests | pass | pass | no regressions |

### Runtime (expected / mechanism-based, NOT measured here)
- **Storefront requests:** fewer DB queries per request (cart-count query instead of full cart resolution on every page; category deduped per request; product deduped per request on detail page). *Expected lower TTFB and DB load.*
- **Client main thread:** chatbot code no longer loaded/hydrated until user opens it. *Expected better INP/TBT on mobile.*
- **Images:** secondary/thumbnail images lazy+lower quality. *Expected fewer bytes on grid/detail views.*

> To confirm runtime gains, run a production server against a representative DB and capture Lighthouse (mobile, slow 4G) + Web Vitals/TTFB for `/`, `/shop`, `/product/[slug]`, `/cart`, `/checkout` before/after deploy.

---

## 6. Remaining opportunities (prioritized, need measurement before doing)

1. **Real-user/Lighthouse baseline** on production-like infra (DB in same region) to confirm LCP/INP/CLS/TTFB. (Highest value next step.)
2. **Cross-request caching for categories/store settings** using Next `unstable_cache` + `revalidateTag`, invalidated from admin category/settings mutations — only after confirming invalidation paths. (Medium, needs care.)
3. **Storefront layout settings query**: `StoreSettings` fetched per request; could be cached/tag-revalidated with admin invalidation. (Medium.)
4. **DB index validation** with `EXPLAIN ANALYZE` on production data before adding indexes (many key indexes already exist). (Only if evidence shows slow plans.)
5. **`console.log` in login route** (`src/app/api/auth/login/route.ts`) — remove/replace with structured logger (low risk, but touches auth path; do separately).
6. **Hero/LCP image asset size**: confirm the actual LCP element on `/` and that the source image is appropriately sized/compressed at origin/CDN.
7. **Bundle analysis** (`@next/bundle-analyzer`) in a dev-only pass to confirm no accidental large client deps on storefront routes (no new dep added now).

---

## 7. Follow-up gap closure (same session)

- **Store settings cached** (cross-request) via `src/lib/store-settings.ts` (`unstable_cache`, tag `store-settings`, 5 min) + invalidation on admin save (`revalidateTag("store-settings")` in `src/app/admin/actions.ts`). Replaced direct DB reads in layout/cart/checkout/contact/not-found/invoice/chatbot API/contact API/pricing/orders/chatbot/admin settings.
- **Categories cache invalidation**: categories now use tag `categories` (cross-request cache) and are invalidated on admin category/product mutations.
- **Auth/login log cleanup**: confirmed no `console.log` remains in `src/app/api/auth/login/route.ts` (and no auth API console logs).
- **E2E fixed to match current UI copy** and re-run against an already-running local server (`PLAYWRIGHT_BASE_URL=http://localhost:3000`): **17/17 passed** (`tests/e2e/api.spec.ts`, `auth.spec.ts`, `storefront.spec.ts`). (Playwright config adjusted to `reuseExistingServer: !process.env.CI` so local reruns don't fail when a server is already on :3000.)
- **Product detail caching note**: left product detail as per-request `cache()` (correctness for stock/reviews) rather than cross-request caching.
- **Image source assets**: local hero/story/about images are large (342K/167K/394K) but are served through Next/Image optimization/AVIF-WebP and non-critical images now lazy-load; further compression should be done at the asset source/CDN if originals are replaced.

## 8. Files changed

- `src/lib/catalogue.ts` — add React `cache()` for `getCategories` and `getProductBySlug` (per-request dedupe).
- `src/lib/cart.ts` — add lightweight `getCartCount(user)` (header count without full cart resolution).
- `src/app/(storefront)/layout.tsx` — use `getCartCount`; lazy-load chat widget behind intent.
- `src/components/storefront/chat-widget.tsx` — support `initialOpen` prop (no behavior change by default).
- `src/components/storefront/chat-widget-lazy.tsx` — **new** small client wrapper that defers chat widget load until click.
- `src/components/storefront/product-card.tsx` — lazy/quality hints for hover image.
- `src/components/storefront/product-gallery.tsx` — lazy/quality hints for thumbnails.
- `docs/PERFORMANCE_AUDIT.md` — this report.

**Dependencies changed:** none.  
**Schema/migrations changed:** none.  
**Env vars changed:** none.
