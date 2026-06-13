# Reclaim

Subscription retention for Shopify. Reclaim catches a subscriber the moment they
try to cancel and offers a pause, swap, or discount to keep them, and it recovers
failed renewal payments with smart retries plus a "update your card" email.

Built on the official Shopify Remix app stack: `@shopify/shopify-app-remix`,
Polaris, App Bridge, Prisma. Runs on Node 20+.

---

## What's built (this repo)

- Embedded admin app: **Dashboard** (animated recovered-revenue / saved / recovered stats), **Insights** (cancel reasons + which saves actually win), **Recoveries** log, **Settings**.
- **Cancel intercept**: a theme app extension + app-proxy endpoint with an animated, mobile-first, reason-aware save flow. It asks why the subscriber is leaving, then shows the best saves for that reason: **pause, skip an order, get it less often, discount, or switch plan**.
- **Reason-aware offer engine** (`models/offers.js`): matches offers to cancel reasons to maximise save rate.
- **Win-back**: emails a return offer when a subscriber cancels anyway.
- **Dunning**: a `billing-failure` webhook opens a recovery, schedules retries on your cadence, and sends the customer a card-update email (Resend).
- **Retry job**: a protected cron endpoint that re-attempts due charges.
- Billing wired to a single $29/mo plan with a 14-day trial.

## What you still wire up (honest list)

- **Pause, discount, and true plan-swap are all implemented** (`saveActions.server.js`). Swap moves the subscriber to a cheaper variant/selling plan you set in Settings, with a discount fallback when no target is configured. All three mutate live contracts, so test them on a dev store before launch — they have not yet hit a real contract.
- **The cancel selector** depends on which subscription portal you use (Shopify native customer accounts, or an app like Loop/Recharge). Set the right CSS selector in the theme extension settings.
- First run needs the usual `npm install` + `shopify app dev` pass to bind credentials and create the app in your Partner account.

---

## What to create / connect

| # | Thing | Why | Cost |
|---|-------|-----|------|
| 1 | **Shopify Partner account** + a **development store** | Build and test the app | Free |
| 2 | **Shopify CLI** (`npm i -g @shopify/cli@latest`) | Scaffold, run, deploy | Free |
| 3 | **GitHub repo** | Version control + deploy source | Free |
| 4 | **Resend account** (API key + verified sender) | Dunning emails | Free tier |
| 5 | **A host** for production: Fly.io, Railway, or Vercel | Run the app + cron | ~$5/mo |
| 6 | **Postgres** for production (Neon or Supabase) | Replace dev SQLite | Free tier |

You do **not** need Stripe — Shopify's Billing API handles the app subscription.

---

## Setup

```bash
# 1. Install deps
npm install

# 2. Copy env and fill in what you have (CLI fills Shopify values on first run)
cp .env.example .env

# 3. Create the local database
npm run setup

# 4. Link to your Shopify app (creates it in your Partner account)
npm run config:link

# 5. Run it against your dev store
npm run dev
```

`shopify app dev` opens a tunnel, installs the app on your dev store, and hot-reloads.

### Turn on the cancel intercept
In your dev store admin: Online Store → Themes → Customize → App embeds → enable
**Reclaim cancel intercept**, then set the cancel-button CSS selector to match your
subscription portal.

---

## How it works (map)

```
Subscriber clicks "cancel"
        │  (theme extension: reclaim-intercept.js)
        ▼
GET /apps/reclaim/offers ──► proxy.offers.jsx ──► save offer modal
        │ accepts pause                          │ declines
        ▼                                        ▼
subscriptionContractPause                   contract cancels
   (saved)                                  (lost)

Renewal charge fails
        ▼
webhooks.billing-failure ──► dunning.openRecovery ──► retry schedule + Resend email
        ▼
/api/cron-retries (hourly) ──► retryCharge ──► subscriptionBillingAttemptCreate
        ▼
webhooks.billing-success ──► markRecovered  ✅
```

## Running retries
Trigger the retry job hourly from your host's scheduler:

```
GET https://YOUR_APP_URL/api/cron-retries?token=CRON_SECRET
```

On Fly.io use a `[ [services] ]` cron or a separate scheduled machine; on Railway
use a cron service; or use any external pinger (cron-job.org).

## Deploy
1. Push to GitHub.
2. Connect the repo to Fly/Railway/Vercel, set all env vars from `.env`.
3. Switch `prisma/schema.prisma` datasource to `postgresql` and set `DATABASE_URL`.
4. `npm run deploy` to push app config + extensions to Shopify.

## Submit to the App Store
- Polaris UI is required for review (done).
- Add a privacy policy + GDPR webhooks (customers/redact, shop/redact, customers/data_request).
- Fill the listing, screenshots, and pricing in the Partner dashboard.

---

## Scripts
- `npm run dev` — run against your dev store
- `npm run setup` — generate Prisma client + run migrations
- `npm run deploy` — deploy app config and extensions
- `npm run config:link` — bind this repo to your Shopify app

## Status
This is a complete MVP scaffold, not a finished product. The architecture and core
flows are implemented; expect a debug pass on first run and finish the swap/discount
actions and GDPR webhooks before going live.
