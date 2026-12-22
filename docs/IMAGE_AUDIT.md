<!-- MELOS-ASSET REPLACEMENT NOTE: Old image assets were replaced by /public/images/melos/* sourced from /public/Melos asset on 2026-12-21. Paths below may be historical. -->
# Melo's Spices — Image Audit

Date: 2026-12-19

## Scope
Audited all image references in `src/`, `public/images/`, and `prisma/seed.ts` (app router, components, storefront, account, admin, CSS, metadata, seed data). No database records were modified.

## Existing image inventory (before this task)
All files below existed under `public/images/` as JPEG. Dimensions from file metadata; sizes in bytes.

| Path | Dimensions | Size | Used in | Status |
|---|---:|---:|---|---|
| `/images/hero-spices.jpg` | 2000x1300 | 350091 | `src/app/layout.tsx` OG/Twitter; homepage hero fallback | Replaced with WebP; now social uses purpose-built OG image |
| `/images/about-spices.jpg` | 1600x1100 | 402669 | About page; homepage story section | Converted to WebP and references updated |
| `/images/story-cinnamon.jpg` | 1400x1000 | 170640 | About page; homepage story section | Converted to WebP and references updated |
| `/images/categories/*.jpg` (7) | 1200x900 | 67k–267k each | Seed categories; category pages; homepage/categories cards | Converted to WebP; seed/references updated |
| `/images/products/*.jpg` (18) | 1200x1500 | 98k–452k each | Seed products/galleries; product cards, detail, cart, checkout, orders, admin | Converted to WebP; seed/references updated |
| No logo file | — | — | Brand wordmark rendered in text (`SiteHeader`, `SiteFooter`) | Added `src/app/icon.svg` favicon/app icon (brand mark, no text replacement) |
| No chatbot avatar | — | — | Chatbot header used Sparkles icon | Added branded avatar asset and integrated into chat widget |
| No empty-state art | — | — | Cart/wishlist used generic icons | Added SVG illustrations and integrated |
| No dedicated OG image | — | — | Root metadata used hero photo | Added branded OG image (SVG source + PNG) and updated metadata |

## Current image inventory (after optimization/conversion)
Original JPEG files remain in `public/images/` for compatibility with already-seeded database URLs and admin uploads. New WebP files are now the canonical references in code/seed.

- 28 source JPEGs retained.
- 28 optimized WebP derivatives generated (AVIF/WebP pipeline remains enabled in `next.config.ts`; WebP generated with sharp quality 82).
- Branding/social/illustration assets added:
  - `src/app/icon.svg` (Next app icon)
  - `public/images/social/og-default.svg` + `.png`
  - `public/images/branding/chatbot/melos-chatbot-avatar.svg` + `.png`
  - `public/images/illustrations/empty-cart.svg`, `empty-search.svg`, `error.svg`

## Notes
- Product image names remain mapped to the real catalogue names in `prisma/seed.ts` (e.g. black pepper, cinnamon, turmeric, jollof blend, suya, gift set). No product-to-image relationships were invented.
- Remote image support (`images.unsplash.com`, `res.cloudinary.com`) remains configured for existing uploads/admin workflow; no remote URLs were invented or used in this pass.
- Dark mode: existing app does not implement a dark theme; no dark-mode image variants required.
- No broken image URLs were introduced; all `/images/...webp` paths correspond to generated files. Existing seeded DB rows may still reference `.jpg` URLs; originals were retained so those URLs remain valid until the database is reseeded with the updated WebP paths.
- Testimonial product thumbnails were changed from `fill` to explicit 44x44 `Image` sizing, preventing an oversized `w=3840` optimizer request for a 44px thumbnail.
- Added `images.qualities: [70, 75]` in `next.config.ts` so the existing `quality={70}` hints are valid under Next.js 16.
