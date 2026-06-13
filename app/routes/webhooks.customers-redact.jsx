import { authenticate } from "../shopify.server";
import prisma from "../db.server";

// Shopify mandatory compliance webhook. Delete this customer's data.
export const action = async ({ request }) => {
  const { shop, payload } = await authenticate.webhook(request);
  const customerId = payload?.customer?.id
    ? `gid://shopify/Customer/${payload.customer.id}`
    : null;

  if (customerId) {
    await Promise.all([
      prisma.saveEvent.deleteMany({ where: { shop, customerId } }),
      prisma.retryAttempt.deleteMany({ where: { shop, customerId } }),
    ]);
  }
  return new Response(null, { status: 200 });
};
