# Domain Setup (when the real domain is purchased)

Melo's Spices does **not** require a purchased domain for local development. Use `http://localhost:3000`.

## When domain is ready

1. **Purchase & DNS**
   - Point apex/www to hosting provider (Vercel/host) per provider instructions.
2. **HTTPS**
   - Enable TLS certificate (automatic on most managed hosts). Verify HTTPS redirect.
3. **App URL**
   - Set `NEXT_PUBLIC_APP_URL=https://<your-domain>` in production environment.
   - Redeploy/restart app.
4. **Email domain (SMTP/Resend/etc.)**
   - Verify sending domain in provider.
   - Add SPF, DKIM, DMARC DNS records as provider specifies.
   - Set `EMAIL_FROM` to a verified sender (e.g. `Melo's Spices <hello@your-domain>`).
5. **Paystack**
   - Set `PAYSTACK_CALLBACK_URL=https://<your-domain>/checkout/callback`.
   - Configure webhook URL: `https://<your-domain>/api/webhooks/paystack`.
   - Use live keys and webhook secret in production only.
6. **Auth/links**
   - Confirm verification/reset links use the configured app URL (server uses trusted `NEXT_PUBLIC_APP_URL`).
7. **Verification checklist**
   - Register + verify email works.
   - Password reset works.
   - Checkout + Paystack verify + webhook works (sandbox first, then live).
   - Admin uploads and static assets load over HTTPS.
   - Health endpoint responds.

## No-code-change expectation

After domain purchase, only environment/DNS/provider configuration should be needed (no source rewrites) assuming the real domain is set in env vars.
