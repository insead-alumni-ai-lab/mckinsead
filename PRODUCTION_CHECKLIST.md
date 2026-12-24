# mckinsead — Production / commercialisation checklist

Sprint 23. Code-side readiness is in the app; items marked **Lu** need a
human/account action. Never paste secret values into chat or git: set
them in the provider dashboard (Convex / Vercel / Stripe / Resend).

## 1. Legal (before first paying customer)

- [x] Company details completed in `deploy/src/lib/legalContent.ts`
      (Hotep Conseil, SARL unipersonnelle/EURL, capital €3,000, SIRET,
      registered address, EU VAT, publication director, Vercel/Convex
      host details — 24 Dec 2026). Pages live at `/cgv`,
      `/confidentialite`, `/mentions-legales` (+ `/terms`, `/privacy`,
      `/legal`), linked from footer, signup and Settings.
- [ ] **Lu** Have CGV/privacy reviewed (consumer withdrawal, VAT on
      digital services B2C in EU = OSS scheme, invoicing mentions).
- [ ] Decide seller status for Stripe (company vs individual) — must
      match the legal notice and invoices.

## 2. Stripe (test first, then live)

Env vars in Convex (names only): `STRIPE_RESTRICTED_KEY`,
`STRIPE_WEBHOOK_SECRET`, `SITE_URL=https://mckinsead.com`
(`STRIPE_PUBLISHABLE_KEY` is unused by checkout; optional).

- [ ] **Lu** Stripe dashboard: activate account, complete business
      verification, set statement descriptor, payout bank account.
- [ ] **Lu** Enable Customer Portal (Settings → Billing → Portal):
      allow cancel + payment-method update + invoice history.
      `createPortal` fails until the portal is configured.
- [ ] **Lu** Create webhook endpoint pointing to the Convex HTTP URL
      `https://<deployment>.convex.site/stripe/webhook` with events:
      `checkout.session.completed`, `customer.subscription.created`,
      `customer.subscription.updated`, `customer.subscription.deleted`.
      Copy its signing secret into `STRIPE_WEBHOOK_SECRET`.
- [ ] **Lu** Decide tax: Stripe Tax / automatic tax is NOT enabled in
      code (price is €49 inline). Either enable Stripe Tax + register
      for OSS, or confirm €49 TTC handling with an accountant.
- [ ] Test-mode verification (test keys + test webhook secret):
  1. Sign up, exhaust/skip trial, click Upgrade → Checkout €49.
  2. Pay with `4242 4242 4242 4242` → dashboard shows
     "payment received", plan becomes Founder via webhook only.
  3. Cancel checkout → back on dashboard, "no charge", plan unchanged.
  4. Declined card `4000 0000 0000 0002` → no plan granted.
  5. Settings → Manage → portal: cancel subscription → webhook sets
     plan back to free/canceled at period end.
  6. Already-subscribed user clicking Upgrade gets ALREADY_SUBSCRIBED,
     no second subscription.
  7. Delete account with live subscription → Stripe subscription
     cancelled, data erased.
- [ ] Switch to live keys + live webhook secret; repeat 2 with a real
      card and refund.

Known behaviour: activation is webhook-only; incomplete/unpaid Stripe
statuses never grant access; past_due blocks new engagements until the
payment succeeds (subscription.updated reactivates).

## 3. Hosting — commercial compliance

- [ ] **Lu** Vercel Hobby is non-commercial: before charging, either
      upgrade the Vercel team to Pro (disable seat auto-approval) or
      move to Cloudflare Pages (free, private repo OK). Repo is public
      for now by decision; revisit visibility at commercialisation.
- [ ] Domain `mckinsead.com` on the production deployment, HTTPS,
      `www` redirect decided, DNS at Cloudflare (Resend records already
      verified there: SPF/DKIM for `info@mckinsead.com`).

## 4. Convex environments

Current state: ONE Convex deployment shared by production, Vercel
previews and local dev; previews push functions to it.

- [ ] **Lu** Before real customer data matters: create separate prod
      and preview/dev deployments. Vercel Production gets the prod
      deploy key only; Preview gets a preview deploy key only. Never
      put the prod key in Preview.
- [ ] Re-set all env vars on the new prod deployment (inventory below)
      and point the Stripe webhook + `SITE_URL` at production.
- [ ] Backups: Convex dashboard → export/snapshot schedule decided;
      test a restore on a dev deployment. Export before schema changes.
- [ ] Monitoring: Convex logs + Vercel logs checked weekly; Stripe
      webhook delivery failures alert (Stripe dashboard notifications);
      Resend bounce/complaint monitoring.

## 5. Env var inventory (names only)

Convex: `STRIPE_RESTRICTED_KEY`, `STRIPE_WEBHOOK_SECRET`, `SITE_URL`,
`RESEND_API_KEY`, `EMAIL_FROM`, `TAVILY_API_KEY`,
`BYOK_ENCRYPTION_KEY`, `ANTHROPIC_API_KEY` / `OPENAI_API_KEY`
(cloud AI), optional `ANTHROPIC_MODEL`, `OPENAI_MODEL`,
`ANTHROPIC_BASE_URL`, `OPENAI_BASE_URL`, auth keys managed by Convex
Auth (`JWT_PRIVATE_KEY`, `JWKS`).
Vercel: `CONVEX_DEPLOY_KEY` (scoped per environment, see §4).
Keep `BYOK_ENCRYPTION_KEY` backed up in a password manager: losing it
means stored BYOK keys must be re-entered.

## 6. GDPR / account basics (in app)

- Export my data (Settings, JSON, API keys never included).
- Delete account: cancels Stripe subscription, erases engagements,
  sources, chat, versions, shares, keys, preferences, analytics.
- Reminders opt-out in Settings → Notifications.
- [ ] **Lu** Decide data-retention for backups and Stripe invoices,
      and a process for access/erasure requests to info@mckinsead.com.
