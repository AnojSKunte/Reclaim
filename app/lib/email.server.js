// Sends the "your payment didn't go through, update your card" email that
// actually recovers most failed subscription payments.
//
// Uses Resend (https://resend.com) — set RESEND_API_KEY and FROM_EMAIL in .env.
// Swap for Postmark/SendGrid by changing the fetch call below.

export async function sendPaymentUpdateEmail({ shop, admin, customerId, amount, currency }) {
  if (!process.env.RESEND_API_KEY) {
    console.warn("[reclaim] RESEND_API_KEY not set — skipping dunning email");
    return;
  }
  if (!customerId) return;

  // Look up the customer's email + name from Shopify.
  const query = `#graphql
    query reclaimCustomer($id: ID!) {
      customer(id: $id) {
        email
        firstName
      }
    }`;
  const res = await admin.graphql(query, { variables: { id: customerId } });
  const body = await res.json();
  const customer = body?.data?.customer;
  if (!customer?.email) return;

  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
  }).format(amount || 0);

  // Send the customer to their account page to update the card. This is a real
  // page on every store. Best practice for the dev-store pass: replace with
  // Shopify's customerPaymentMethodGetUpdateUrl for a one-tap update link.
  const updateUrl = shop ? `https://${shop}/account` : (process.env.SHOPIFY_APP_URL || "#");

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;color:#10231a">
      <h2 style="margin-bottom:8px">Hi ${customer.firstName || "there"},</h2>
      <p>We tried to renew your subscription (${money}) but your card didn't go through.</p>
      <p>It's usually an expired or replaced card. Update it in a tap and you won't miss a thing.</p>
      <p style="margin:24px 0">
        <a href="${updateUrl}"
           style="background:#127A45;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none">
          Update payment method
        </a>
      </p>
      <p style="color:#566860;font-size:13px">If you've already fixed this, you can ignore this email.</p>
    </div>`;

  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.FROM_EMAIL || "Reclaim <onboarding@resend.dev>",
      to: customer.email,
      subject: "Quick fix needed for your subscription",
      html,
    }),
  });
}
