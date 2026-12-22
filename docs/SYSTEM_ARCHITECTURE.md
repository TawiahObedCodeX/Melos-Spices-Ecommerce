# System Architecture

> Melo's Spices — premium botanical spice e-commerce platform (Ghana)

This document describes the technical architecture of the Melo's Spices web application: how the storefront, admin workspace, APIs, business logic, database, and external services work together.

**GitHub view (renders diagrams):** [`docs/SYSTEM_ARCHITECTURE.md`](./SYSTEM_ARCHITECTURE.md)  
**Direct GitHub link:** `https://github.com/TawiahObedCodeX/Melos-Spices-Ecommerce/blob/main/docs/SYSTEM_ARCHITECTURE.md`

---

## 1. Architecture Goals

- **Trustworthy commerce:** server-authoritative pricing, stock, coupons, taxes, and payment verification.
- **Operational clarity:** one platform for customer shopping and internal store management.
- **Security by default:** DB-backed sessions, RBAC permissions, validation, origin checks, rate limiting, and audit logs.
- **Maintainable structure:** clear separation between UI routes, API handlers, business logic, and data access.
- **Production-oriented design:** transactional workflows, idempotent payment settlement, and observable failure handling.

---

## 2. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend / Full-stack framework | Next.js 15 (App Router), React 19 | Storefront, account, admin UI, server rendering, server actions, route handlers |
| Language | TypeScript (strict) | Type-safe application and domain logic |
| Styling | Tailwind CSS 4 + design tokens | Consistent Melo's Spices UI system |
| Database | PostgreSQL | Relational data, transactions, constraints, reporting source |
| ORM | Prisma ORM | Typed schema, migrations, database access |
| Authentication | Custom DB-backed auth (bcrypt + hashed session tokens) | Secure login/session management and RBAC |
| Payments | Paystack | Payment initialization, verification, signed webhooks |
| AI Assistant | OpenAI tool calling + deterministic fallback | Grounded product/store support responses |
| Email | Nodemailer + notification outbox | Transactional/support email delivery with failure tracking |
| Testing | Vitest + Playwright | Unit/integration checks and end-to-end flows |
| Runtime/Deployment target | Node.js + Next.js server runtime | Web app + API in one deployable application |

---

## 3. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Clients["Users & External Actors"]
        C["Customer Browser"]
        S["Admin / Staff Browser"]
        P["Paystack"]
    end

    subgraph Platform["Melo's Spices Platform (Next.js 15 App Router)"]
        subgraph UI["Presentation Layer"]
            SF["Storefront<br/>Home / Shop / Product / Categories / Search / Content"]
            AC["Customer Account<br/>Orders / Invoices / Wishlist / Addresses / Profile / Support"]
            AD["Admin Workspace<br/>Dashboard / Products / Inventory / Orders / Customers / Coupons / Shipping / CMS / Roles"]
        end

        subgraph API["Server Entry Points"]
            SA["Server Components<br/>& Server Actions"]
            RH["Route Handlers (/api/*)<br/>Auth / Cart / Checkout / Payments / Webhook / Chatbot / Account / Admin"]
        end

        subgraph CORE["Business Logic Layer (src/lib)"]
            AUTH["Auth & RBAC<br/>sessions, passwords, permissions, audit"]
            CART["Cart & Pricing<br/>cart resolution, quote, coupons, shipping, tax"]
            ORD["Orders & Inventory<br/>reservation, settlement, transitions, refunds"]
            PAY["Payments<br/>Paystack init / verify / webhook orchestration"]
            CHAT["AI Assistant<br/>allow-listed tools + safe fallback"]
            NOTIF["Notifications<br/>in-app + email outbox"]
            CAT["Catalogue / Content / Support<br/>products, categories, CMS, reviews, contact"]
        end

        SEC["Cross-Cutting Controls<br/>Zod validation • origin checks • rate limiting • safe errors • logging/audit"]
    end

    subgraph External["Data & External Services"]
        DB[("PostgreSQL<br/>Prisma schema + migrations")]
        PAYAPI["Paystack API"]
        SMTP["SMTP Email Provider"]
        OAI["OpenAI API<br/>(optional)"]
    end

    C --> SF
    C --> AC
    S --> AD

    SF --> SA
    AC --> SA
    AD --> SA
    SF --> RH
    AC --> RH
    AD --> RH

    SA --> SEC
    RH --> SEC

    SEC --> AUTH
    SEC --> CART
    SEC --> ORD
    SEC --> PAY
    SEC --> CHAT
    SEC --> NOTIF
    SEC --> CAT

    AUTH --> DB
    CART --> DB
    ORD --> DB
    PAY --> DB
    CHAT --> DB
    NOTIF --> DB
    CAT --> DB

    PAY --> PAYAPI
    P -->|"Signed webhook (HMAC-SHA512)"| RH
    NOTIF --> SMTP
    CHAT -->|"Tool-calling (optional)"| OAI
```

---

## 4. Application Layer Architecture

```mermaid
flowchart LR
    subgraph Client["Browser"]
        UI["React UI<br/>Server Components + Client Components"]
        FORMS["Forms / Cart / Checkout Actions"]
    end

    subgraph Next["Next.js Application"]
        ROUTES["App Routes<br/>src/app/(storefront), /account, /admin, /auth"]
        ACTIONS["Server Actions<br/>mutations with server-side checks"]
        APIS["API Route Handlers<br/>src/app/api/**"]
        VALID["Validation & Security<br/>Zod schemas, origin checks, rate limits"]
        SERVICES["Domain Services<br/>src/lib/**"]
        PRISMA["Prisma Client<br/>src/lib/db.ts"]
    end

    subgraph Infra["Infrastructure / Integrations"]
        POSTGRES[("PostgreSQL")]
        PAYSTACK["Paystack"]
        MAIL["SMTP"]
        OPENAI["OpenAI"]
    end

    UI --> ROUTES
    FORMS --> ACTIONS
    FORMS --> APIS
    ROUTES --> ACTIONS
    ROUTES --> SERVICES
    ACTIONS --> VALID
    APIS --> VALID
    VALID --> SERVICES
    SERVICES --> PRISMA
    PRISMA --> POSTGRES
    SERVICES --> PAYSTACK
    SERVICES --> MAIL
    SERVICES --> OPENAI
```

### Layer responsibilities

| Layer | Responsibility | Examples |
|---|---|---|
| Presentation | Render pages and collect user input | Storefront pages, account screens, admin screens |
| Server entry points | Receive requests/mutations and enforce request-level controls | Server actions, `/api/cart`, `/api/checkout`, `/api/webhooks/paystack` |
| Domain/business logic | Apply business rules and transactional workflows | Pricing quote, order creation, inventory reservation, payment settlement |
| Data access | Persist/query authoritative data | Prisma models, PostgreSQL constraints/transactions |
| External integrations | Connect to third-party services safely | Paystack, SMTP, OpenAI |

---

## 5. Core Runtime Flows

### 5.1 Checkout and Paystack Payment Flow

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant UI as Checkout UI
    participant App as Next.js Server (API/Actions)
    participant Biz as Order/Payment Logic
    participant DB as PostgreSQL
    participant Paystack as Paystack

    Customer->>UI: Review cart and submit checkout
    UI->>App: Checkout request
    App->>Biz: Validate input, session/cart, shipping details
    Biz->>DB: Recalculate prices, coupon, shipping, tax, stock
    DB-->>Biz: Authoritative quote
    Biz->>DB: Transaction: create order + items + reserve inventory + payment attempt
    DB-->>Biz: Order created (pending payment)
    Biz->>Paystack: Initialize transaction (server amount + reference)
    Paystack-->>Biz: Authorization URL / reference
    Biz-->>UI: Return payment redirect details
    UI->>Paystack: Customer completes payment
    Paystack-->>UI: Redirect to callback URL
    UI->>App: Callback/verification request
    App->>Paystack: Verify transaction server-side
    Paystack-->>App: Payment status + amount + currency + reference
    App->>Biz: Idempotent settlement
    Biz->>DB: Mark payment paid, mark order PAID, record audit/notifications

    Note over Paystack,App: Asynchronous confirmation
    Paystack->>App: Signed webhook POST /api/webhooks/paystack
    App->>Biz: Verify signature + idempotent settlement
    Biz->>DB: No-op if already settled (safe replay handling)
```

**Key guarantees**
- Client totals are not trusted; the server recalculates the order quote.
- Orders are marked paid only after server-side verification (callback or webhook).
- Webhook/callback settlement is idempotent to prevent duplicate processing.
- Inventory reservation/deduction runs in transactional workflows.

### 5.2 Customer Authentication and Access Flow

```mermaid
flowchart TD
    A["User submits login/register request"] --> B["Validate input (Zod)"]
    B --> C{"Valid credentials / request?"}
    C -- No --> D["Return safe error"]
    C -- Yes --> E["Auth service (src/lib/auth)"]
    E --> F["Verify password / create user / manage tokens"]
    F --> G[("PostgreSQL: users, sessions, roles, tokens")]
    G --> H["Set secure session cookie"]
    H --> I{"Accessing protected area?"}
    I -- Account --> J["Require authenticated customer session"]
    I -- Admin --> K["Require session + RBAC permission"]
    J --> L["Allow account page/API"]
    K --> M{"Permission granted?"}
    M -- Yes --> N["Allow admin page/action"]
    M -- No --> O["Deny access"]
```

### 5.3 AI Chatbot Flow

```mermaid
flowchart LR
    U["Customer asks question"] --> API["/api/chatbot"]
    API --> GUARD["Validate + rate limit + conversation context"]
    GUARD --> MODE{"OpenAI configured?"}
    MODE -- Yes --> LLM["OpenAI tool-calling"]
    MODE -- No --> FALLBACK["Deterministic grounded fallback"]
    LLM --> TOOLS["Allow-listed server tools only"]
    FALLBACK --> TOOLS
    TOOLS --> DATA[("PostgreSQL / product-policy-order data")]
    DATA --> TOOLS
    TOOLS --> RESP["Safe response (no raw SQL, ownership checks)"]
    RESP --> U
```

---

## 6. Domain / Data Architecture

```mermaid
flowchart TB
    subgraph Identity["Identity & Access"]
        U["User"]
        R["Role"]
        P["Permission"]
        RP["RolePermission"]
        S["Session"]
        T["Verification / Reset Tokens"]
        AL["AuditLog"]
    end

    subgraph Commerce["Catalog & Shopping"]
        CAT["Category"]
        PROD["Product"]
        IMG["ProductImage"]
        INV["Inventory"]
        CART["Cart"]
        CI["CartItem"]
        W["WishlistItem"]
        REV["Review"]
    end

    subgraph Sales["Checkout & Orders"]
        ADDR["Address"]
        ORDER["Order"]
        OI["OrderItem"]
        PAY["Payment"]
        SHIP["Shipment / ShippingRule"]
        COUP["Coupon / CouponRedemption"]
    end

    subgraph Ops["Operations & Support"]
        CASE["SupportCase / SupportMessage"]
        NOTE["Notification"]
        CHAT["ChatConversation / ChatMessage"]
    end

    U --> S
    U --> R
    R --> RP
    P --> RP
    U --> AL
    U --> CART
    CART --> CI
    PROD --> CI
    CAT --> PROD
    PROD --> IMG
    PROD --> INV
    U --> W
    PROD --> W
    U --> ADDR
    U --> ORDER
    ORDER --> OI
    PROD --> OI
    ORDER --> PAY
    ORDER --> SHIP
    COUP --> ORDER
    U --> CASE
    CASE --> NOTE
    U --> CHAT
```

**Data integrity practices**
- PostgreSQL relational constraints and foreign keys.
- Prisma migrations as schema change history.
- Transactional inventory/order/payment operations.
- Money handled with safe numeric/decimal handling (no client-trusted totals).
- Audit records for security-relevant/admin actions.

---

## 7. API / Interface Surface (Summary)

| Area | Interface | Purpose |
|---|---|---|
| Auth | `/api/auth/*` | Register, login, logout, verification, password reset |
| Cart & checkout | `/api/cart`, `/api/checkout`, `/api/checkout/quote`, `/api/shipping` | Cart management and server-priced checkout |
| Payments | `/api/webhooks/paystack` (+ payment/verification flow) | Secure Paystack settlement handling |
| Customer account | `/api/account/*`, `/api/wishlist`, `/api/reviews` | Profile, addresses, support, wishlist, reviews |
| Storefront utilities | `/api/contact`, `/api/newsletter`, `/api/chatbot`, `/api/health` | Contact/newsletter/chat/health endpoints |
| Admin operations | `/api/admin/*` + admin server actions/pages | Analytics, uploads, and protected management workflows |

For endpoint-level details, see `docs/API_DOCUMENTATION.md`.

---

## 8. Security Architecture

```mermaid
flowchart TB
    REQ["Incoming Request"] --> V["Input Validation (Zod)"]
    V --> O["Origin / Method / Request checks"]
    O --> RL["Rate Limiting (sensitive endpoints)"]
    RL --> AUTHZ{"Authenticated?"}
    AUTHZ -- No --> PUB{"Public route?"}
    PUB -- Yes --> APP["Public business logic"]
    PUB -- No --> DENY1["401/Redirect"]
    AUTHZ -- Yes --> PERM{"RBAC permission required?"}
    PERM -- No --> APP
    PERM -- Yes --> CHECK{"Has permission?"}
    CHECK -- No --> DENY2["403 / Access denied"]
    CHECK -- Yes --> APP
    APP --> AUDIT["Audit log / safe errors / transaction safeguards"]
```

**Security controls**
- Password hashing with bcrypt; session tokens stored hashed.
- Server-enforced RBAC for admin pages/actions.
- Zod validation on inputs.
- Origin checks and rate limiting for sensitive routes.
- Paystack webhook signature verification (HMAC-SHA512).
- Server-side amount/currency/reference verification before marking payments paid.
- No arbitrary SQL from chatbot; allow-listed tools with ownership checks.

---

## 9. Deployment / Runtime View

```mermaid
flowchart TB
    DEV["Developer / GitHub Repo"] --> CI["Build / Checks<br/>Typecheck, lint, tests"]
    CI --> HOST["Next.js Hosting Runtime<br/>(Vercel or Node-compatible host)"]
    HOST --> APP["Melo's Spices App<br/>UI + Server Actions + API Routes"]
    APP --> DB[("Managed PostgreSQL")]
    APP --> PS["Paystack"]
    APP --> SMTP["SMTP Provider"]
    APP --> OAI["OpenAI (optional)"]
```

**Operational notes**
- Environment variables configure DB, auth secret, Paystack, SMTP, and AI keys.
- Prisma migrations should be applied during deployment.
- Production requires real credential verification (Paystack/SMTP/OpenAI) before go-live.
- Health endpoint (`/api/health`) supports basic runtime checks.

---

## 10. Source Code Map

```text
src/
  app/
    (storefront)/         # Public storefront pages
    account/              # Customer account pages
    admin/                # Admin workspace pages
    api/                  # Route handlers (auth, cart, checkout, webhooks, chatbot, etc.)
  components/             # UI and feature components
  lib/
    auth/                 # Authentication, sessions, RBAC, tokens
    security/             # Origin checks, rate limiting
    validation/           # Zod schemas
    cart.ts               # Cart logic
    pricing.ts            # Server-authoritative quote/pricing
    orders.ts             # Order lifecycle and inventory operations
    paystack.ts           # Paystack client/signature verification
    payments.ts           # Payment orchestration
    chatbot.ts            # AI assistant tools/fallback
    notifications.ts      # Notification/outbox handling
prisma/
  schema.prisma           # Data model
  migrations/             # SQL migrations
  seed.ts                 # Seed data
docs/                     # Architecture, API, security, deployment, testing docs
```

---

## 11. Related Documentation

- `README.md` — project overview and setup
- `docs/API_DOCUMENTATION.md` — endpoint and action reference
- `docs/DATABASE_DESIGN.md` — data model details
- `docs/SECURITY_CHECKLIST.md` — security controls and launch gates
- `docs/DEPLOYMENT_GUIDE.md` — deployment/setup guidance
- `docs/KNOWN_LIMITATIONS.md` — current limitations / non-live-verified areas

---

## 12. Architecture Summary

Melo's Spices uses a single Next.js application to deliver both the customer experience and the business operations system. The UI, server actions, and API routes share a common server-side business logic layer that enforces validation, permissions, pricing integrity, transactional order handling, and secure payment verification. PostgreSQL acts as the system of record, while Paystack, SMTP, and OpenAI are integrated as external services behind controlled server-side boundaries.
