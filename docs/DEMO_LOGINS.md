# Demo Logins (Development Only)

These accounts are created by `npm run db:seed` for **local/development use only**.  
Do **not** use them in production. Before launch, remove or rotate any seeded demo users.

> The login and registration pages intentionally do **not** display demo credentials.  
> Use this file as the reference when you need to sign in with a seeded role.

## Role credentials

| Role | Email | Password | Access |
|---|---|---|---|
| Super Admin | `admin@melosspices.com` | `Admin123!` | Full admin access (staff, settings, all operations) |
| Order Manager | `orders@melosspices.com` | `Admin123!` | Orders, payments, refunds, delivery, shipping |
| Inventory Manager | `inventory@melosspices.com` | `Admin123!` | Products, categories, stock, inventory reporting |
| Customer Support | `support@melosspices.com` | `Admin123!` | Support inbox, customers, reviews, order lookup |
| Customer | `customer@example.com` | `Customer123!` | Storefront account (orders, wishlist, addresses) |

## Notes

- Sign in at `/login` (all roles use the same sign-in page; admin users are redirected to the admin workspace based on permissions).
- The seed refuses to run when `NODE_ENV=production` (see `prisma/seed.ts`).
- For production, set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` and run the seed once, then manage real staff accounts from the admin panel.
