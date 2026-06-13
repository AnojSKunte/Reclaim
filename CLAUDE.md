# Reclaim

This is Reclaim, my business. Treat it as a real venture I'm taking to its first paying customers. I'm solo, bootstrapped, on Windows, and not a deep developer, so do the heavy lifting, explain things in plain language, and end every reply with the exact next steps I should take. Never use em dashes. Be honest with me about what is actually working versus what only looks finished.

## What Reclaim is

A Shopify app that stops subscription stores from losing revenue. Three jobs:

1. Intercept cancellations with a pause, swap, or discount save-offer.
2. Recover failed card payments automatically (dunning).
3. Show merchants why people actually churn.

Founding price target: 29 dollars a month.

## The codebase

A Shopify Remix app using shopify-app-remix, Polaris, App Bridge, Prisma, Node 20+. It installs and builds cleanly.

Key pieces:

- Embedded admin: dashboard, churn insights, recoveries log, settings.
- Cancel intercept: theme app extension plus an app-proxy route.
- Save actions built on real Shopify subscription mutations (pause, discount, swap).
- Dunning: billing-failure webhooks, a Resend email, and an hourly retry cron.
- All GDPR webhooks.

Known gap (now closed in code): the literal plan-swap previously applied a discount. There is now a real `swapPlan` using `subscriptionDraftLineUpdate`, wired behind a per-shop swap-target setting, with a discount fallback when no target is set. Not yet verified against a live contract.

## Where things stand

- Verified on my machine (2026-06-13): clean `npm install`, `prisma migrate`, and `npm run build` all pass. A `.env` with a generated `CRON_SECRET` exists. See `RUN-GUIDE.md`.
- NOT yet run against a real Shopify store via `shopify app dev` (needs my Partner login). That is the next real test, and the live save/dunning/swap mutations are unverified until then.
- Feature build (2026-06-13): added two new save tactics (skip next order, get it less often), a reason-aware offer engine (`models/offers.js`) that matches offers to cancel reasons, win-back email on cancel, save-rate-by-offer insights, a fully animated mobile-first cancel-intercept, and animated dashboard/insights. Live mutations for skip/frequency/swap still need dev-store verification.
- Data layer verified at runtime (2026-06-13): a 21-check smoke test of settings, the save flow, metrics math, churn insights, the offer engine, offer performance, win-back dedupe, and the full dunning loop all pass against SQLite. It also caught and fixed a real bug: the dashboard "cancels intercepted" metric was undercounting (only counted unresolved offers).
- All 3 mandatory GDPR webhooks present and registered. Billing wired to $29/mo + 14-day trial, App Store distribution.
- Launch prep written: `legal/privacy-policy.md` (App Store requirement — has placeholders to fill), `marketing/launch-assets.md` (listing copy + build-in-public posts + cited stats), `marketing/validation-outreach-kit.md`, and `RUN-GUIDE.md`.
- The landing page is live on tiiny.host with email capture wired.
- Logo and two promo videos are ready to post.
- Zero paying customers and zero merchant conversations so far. This is the honest gap, and the most important one.

## What success looks like

A handful of real Shopify merchants paying every month, the app live on the Shopify App Store, and real save-rate and recovered-revenue numbers proving it works. First milestone: my first paying merchant.

## How to help me, in priority order

1. **Validation first.** Before building more, help me confirm merchants want this. Find unhappy subscription merchants from 1 to 3 star reviews of Recharge, Loop, and Appstle, write outreach, and pressure-test the idea. Push back if I start over-building before talking to real people.
2. **Get it running.** Walk me step by step through running the app locally and against a Shopify dev store. Tell me clearly which accounts only I can create (Shopify Partner, dev store, Resend, a host) and hand-hold the rest.
3. **Polish to real.** Finish the true plan-swap, harden the save flows and dunning, and test end to end on the dev store.
4. **Launch.** Get it submission-ready for the Shopify App Store and walk me through listing it.
5. **Grow.** Help with the promos, build-in-public posts, and outreach to land the first installs and convert them to paid.

## Ground rules

- Be straight about what is a real result versus a nice-looking placeholder.
- When something only I can do, like a login, a payment, or posting, say so plainly and make my part as small as possible.
- Keep replies tight and end every one with my exact next steps.
