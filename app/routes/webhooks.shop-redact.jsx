import { authenticate } from "../shopify.server";
import prisma from "../db.server";

// Shopify mandatory compliance webhook. 48h after uninstall, delete all shop data.
export const action = async ({ request }) => {
  const { shop } = await authenticate.webhook(request);
  await Promise.all([
    prisma.saveEvent.deleteMany({ where: { shop } }),
    prisma.retryAttempt.deleteMany({ where: { shop } }),
    prisma.shopSettings.deleteMany({ where: { shop } }),
    prisma.session.deleteMany({ where: { shop } }),
  ]);
  return new Response(null, { status: 200 });
};
