# Reclaim — First Run Guide (Windows)

I've already done everything on this machine that doesn't need your login:
`npm install` ✅, database created ✅ (`prisma migrate`), and `npm run build` ✅ all pass.
A `.env` exists with a real `CRON_SECRET` generated for you.

What's left needs YOUR accounts. That's this guide. ~30–45 min.

---

## Part A — Accounts only you can create (do these first)

| # | What | How | Cost |
|---|------|-----|------|
| 1 | **Shopify Partner account** | partners.shopify.com → sign up | Free |
| 2 | **Development store** | In Partner dashboard: Stores → Add store → Development store. Pick "Test data" so it has fake products. | Free |
| 3 | **Shopify CLI** | In PowerShell: `npm i -g @shopify/cli@latest` | Free |
| 4 | **Resend** (only when you want dunning emails to actually send) | resend.com → get API key → put in `.env` as `RESEND_API_KEY`. Until then, emails are skipped safely. | Free tier |

You do NOT need: Stripe, a host, or Postgres yet. Those are for production launch, not for testing.

---

## Part B — Run it (commands I can't run for you because they need your login)

Open **PowerShell** in this folder and run:

```powershell
# 1. Link this code to a new app in your Partner account (one time).
#    This opens a browser to log in and asks which Partner org to use.
npm run config:link

# 2. Run it against your dev store. This opens a tunnel, installs the app
#    on your dev store, and hot-reloads as you change code.
npm run dev
```

On first `npm run dev`:
- It logs you in (browser).
- It asks to select/create the app and your dev store.
- It auto-fills `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, and `SHOPIFY_APP_URL` in `.env` for you.
- It prints a URL. Press `p` to open the app on your dev store.

If it asks about scopes, accept them — they're already set in `.env` and `shopify.app.toml`.

---

## Part C — See it actually work

1. **Open the embedded app.** You should see the Dashboard, Insights, Recoveries, and Settings tabs (Polaris UI). Click around — confirm nothing errors.
2. **Settings tab:** toggle the save offers, set a discount %. Save. Reload — values should persist (proves the database works).
3. **Cancel intercept** (the storefront piece):
   - Dev store admin → Online Store → Themes → Customize → **App embeds** → enable **Reclaim cancel intercept**.
   - Set the **cancel-button CSS selector** to match your subscription portal. For Shopify native customer accounts the cancel control differs from Recharge/Loop — this is the one setting you must get right per store.
4. **To test a real save**, you need a subscription contract on the dev store (create one via a subscription app or the native subscriptions API). When a subscriber clicks cancel, the modal should appear, ask why, offer pause/swap/discount, and apply it.

---

## Part D — What is verified vs not (be honest with yourself)

**Verified on your machine:**
- Clean install, database migrations, and production build all pass.
- Code compiles with the new true-plan-swap path included.

**NOT yet verified (needs this dev-store run):**
- The live save mutations (pause / discount / swap) actually mutating a real contract.
- The dunning webhook → email → retry loop end to end.
- The true plan-swap (`swapPlan`) against a live contract — it follows Shopify's documented mutations but has never hit a real store. Configure the swap target IDs in Settings to turn it on; leave blank and "swap" safely falls back to a discount.

Don't tell a merchant "it works" until you've watched these happen on the dev store.

---

## Part E — Running the retry cron (later, for production)

The hourly retry job is a protected URL:
```
GET https://YOUR_APP_URL/api/cron-retries?token=<CRON_SECRET from .env>
```
For local testing you can just open that URL in a browser with `npm run dev` running.
In production, trigger it hourly from your host's scheduler or cron-job.org.

---

## Your exact next steps
1. Create the Partner account + a development store with test data (Part A).
2. `npm i -g @shopify/cli@latest`, then `npm run config:link`, then `npm run dev` (Part B).
3. Open the app, click every tab, save a setting and reload (Part C, steps 1–2). Tell me if anything errors — paste the message and I'll fix it.
4. Once it loads clean, do the validation outreach in `marketing/validation-outreach-kit.md` in parallel. The app being runnable means you can say "yes" when a merchant asks to try it.
