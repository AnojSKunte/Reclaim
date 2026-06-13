import { authenticate } from "../shopify.server";
import prisma from "../db.server";

// Shopify mandatory compliance webhook. A customer requested their data.
// Reclaim only stores save/retry events keyed by customer id — return those.
export const action = async ({ request }) => {
  const { shop, payload } = await authenticate.webhook(request);
  const customerId = payload?.customer?.id
    ? `gid://shopify/Customer/${payload.customer.id}`
    : null;

  if (customerId) {
    const [saves, retries] = await Promise.all([
      prisma.saveEvent.findMany({ where: { shop, customerId } }),
      prisma.retryAttempt.findMany({ where: { shop, customerId } }),
    ]);
    console.log(`[reclaim] data request ${shop} ${customerId}:`, {
      saves: saves.length,
      retries: retries.length,
    });
    // In production, deliver this payload to the merchant per Shopify's guidance.
  }
  return new Response(null, { status: 200 });
};
