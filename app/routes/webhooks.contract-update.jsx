import { authenticate } from "../shopify.server";
import { resolveSave } from "../models/recovery.server";

// Fires when a subscription contract changes status. If a contract we tried to
// save ends up cancelled, mark the save attempt as lost; otherwise nothing to do.
export const action = async ({ request }) => {
  const { shop, payload } = await authenticate.webhook(request);

  const contractId = payload?.admin_graphql_api_id || payload?.id;
  const status = (payload?.status || "").toUpperCase();

  try {
    if (contractId && status === "CANCELLED") {
      await resolveSave({
        shop,
        subscriptionContract: String(contractId),
        outcome: "lost",
      });
    }
  } catch (err) {
    console.error("[reclaim] contract-update handler error:", err?.message);
  }

  return new Response(null, { status: 200 });
};
