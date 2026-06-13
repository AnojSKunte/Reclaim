import { authenticate } from "../shopify.server";
import { markRecovered } from "../models/dunning.server";

// Fires when a renewal charge succeeds. If we were recovering this contract,
// count it as a win.
export const action = async ({ request }) => {
  const { shop, payload } = await authenticate.webhook(request);

  const attempt = payload?.subscription_billing_attempt || payload || {};
  const contractId =
    attempt.subscription_contract_id ||
    attempt.admin_graphql_api_subscription_contract_id ||
    payload?.admin_graphql_api_id;

  try {
    await markRecovered({ shop, subscriptionContract: String(contractId) });
  } catch (err) {
    console.error("[reclaim] billing-success handler error:", err?.message);
  }

  return new Response(null, { status: 200 });
};
