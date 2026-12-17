# Billing Security Rules

Server-side entitlement rules for when Stripe/payments are added. All entitlements
are derived and enforced on the backend; the frontend only reflects them.

- **Never grant paid access from `success_url`.** Checkout redirects are untrusted
  UX only. Access changes only when a verified webhook (or a server-side Stripe
  API fetch) confirms payment.
- **Verify webhook signatures on the raw body.** Read the unparsed request body,
  validate the `Stripe-Signature` header with the endpoint secret, and reject
  invalid signatures. Deduplicate events with a unique `stripe_event_id` table so
  replays are no-ops. Be tolerant of out-of-order delivery: always re-fetch the
  subscription/price state from Stripe and process idempotently.
- **Server-side price -> plan map.** Map the Stripe price ID to a plan in backend
  config; ignore any client-supplied price, plan, amount, or currency.
- **Bind subscriptions to a tenant.** Store `firm_id` on the subscription and verify
  the Stripe customer belongs to that firm before applying any event. Reject
  cross-tenant mismatches.
- **Status handling.** `active` and `trialing` allow access. `past_due` allows access
  only until a stored grace-period timestamp, then revokes. `canceled`, `unpaid`,
  and `incomplete_expired` revoke immediately.
- **Deny-by-default entitlements.** Gate every premium/API/download route behind a
  `require_entitlement(feature)` FastAPI dependency that denies unless an active
  entitlement exists. Keep billing behavior behind a `BILLING_ENABLED=false` flag so
  existing environments stay unaffected until enabled.
- **Pilot abuse controls.** Limit pilots to one per firm and per email domain, and
  require a verified email before granting a pilot.
- **Test matrix** (minimum): unpaid checkout, `past_due` within grace, `past_due`
  after grace expiry, `canceled`/`unpaid`/`incomplete_expired`, cross-tenant
  mismatch, webhook replay/dedupe, forged signature, price tampering, and an
  out-of-order/duplicate downgrade that revokes access.

## Implemented

- Tables: `billing_customers` (firm <-> Stripe customer binding), `subscriptions`
  (latest verified state per firm), `stripe_events` (event-id dedupe), migration
  `c4d8e2f6a9b1`.
- Enforcement: `require_entitlement("core")` gates the six private business
  routers (`clients`, `templates`, `requests`, `uploads`, `dashboard`, `audit`).
  `auth`, `public_uploads`, and `jobs` remain reachable. Denials are HTTP 402
  with code `entitlement_required`.
- Endpoints: `POST /api/v1/billing/webhook` (unauthenticated, Stripe-signature
  verified, replay-deduped; 404 when billing is disabled) and
  `GET /api/v1/billing/entitlement` (authenticated status for the current firm).
  There is no checkout/success-URL endpoint that grants access.
- Env vars: `BILLING_ENABLED` (default `false`), `STRIPE_WEBHOOK_SECRET`,
  `STRIPE_PRICE_PLAN_MAP` (`price_id:plan,...`), `BILLING_PAST_DUE_GRACE_DAYS`
  (default `3`), plus `STRIPE_WEBHOOK_TOLERANCE_SECONDS` (default `300`).
- Current gated set is the six private business routers; auth and public uploads
  (plus internal jobs) remain reachable without an entitlement.
