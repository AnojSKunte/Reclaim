# Reclaim Privacy Policy

_Last updated: 13 June 2026_

Reclaim ("Reclaim", "we", "us") is a Shopify application that helps subscription
merchants retain subscribers and recover failed renewal payments. This policy
explains what data Reclaim handles, why, and how. It is written for the merchants
who install Reclaim and for their customers.

> **Action needed before you publish:** replace the bracketed placeholders below
> (business name, contact email, jurisdiction) with your real details. Using a
> dedicated support address (e.g. support@yourdomain.com) is better than a personal
> inbox.

## Who we are
Reclaim is operated by **[Your legal/business name]**, contact: **[support@yourdomain.com]**.

## What data we process
When a merchant installs Reclaim, we process the following through Shopify's APIs and webhooks:

- **Shop information**: the store's myshopify domain and the access token Shopify issues to the app (stored to authenticate API calls).
- **Subscription contract data**: subscription contract IDs, recurring value, and status, used to show save offers and run retention actions (pause, discount, swap).
- **Customer identifiers and contact data**: a customer's Shopify ID, first name, and email address, used solely to send the "update your payment method" email when a renewal payment fails.
- **Retention and recovery events**: records of intercepted cancellations, the offer shown, the outcome (saved/lost), the cancel reason given, and failed-payment recovery attempts. These power the merchant's dashboard and insights.

We do **not** collect or store full payment card numbers. Card updates happen inside Shopify's own checkout/account flows.

## Why we process it (purpose)
- To intercept cancellations and present a pause, discount, or plan-swap offer.
- To recover failed subscription payments by scheduling retries and emailing the customer to update their card.
- To show the merchant aggregate metrics: recovered revenue, save rate, and churn reasons.

## Legal basis
We process this data to provide the service the merchant has installed and configured (performance of a contract), and on the basis of the merchant's and our legitimate interest in reducing involuntary and voluntary churn.

## Sub-processors
- **Shopify** — the platform the app runs on and the source of all merchant/customer data.
- **Resend** (resend.com) — used to deliver the failed-payment ("update your card") email to the merchant's customers.
- **[Your hosting provider, e.g. Fly.io]** and **[your database provider, e.g. Neon]** — where the application and its database run.

We do not sell personal data or share it with third parties for advertising.

## Data retention
Reclaim stores retention and recovery records for as long as the app is installed.
On the mandatory Shopify compliance webhooks we delete data as follows:
- `customers/redact` — we delete that customer's save events and recovery records.
- `shop/redact` — 48 hours after uninstall, we delete all of that shop's data (settings, save events, recovery records, and session).
- `customers/data_request` — we make the relevant stored data available to the merchant on request.

## Customer rights
A store's customers can request access to, or deletion of, their data by contacting the merchant, who can action it through Shopify's data-request and redaction flows (which Reclaim honours automatically).

## Security
Access tokens and customer data are stored in the application's database and used only to operate the service. Email delivery is over TLS via Resend.

## Changes
We may update this policy; the "last updated" date will change accordingly.

## Contact
Questions about this policy: **[support@yourdomain.com]**.
Governing jurisdiction: **[your country/state]**.
