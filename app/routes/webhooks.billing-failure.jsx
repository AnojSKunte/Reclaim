import { authenticate } from "../shopify.server";
import { openRecovery } from "../models/dunning.server";

// Fires when a subscription renewal charge fails. This is where Reclaim earns
// its keep — instead of letting the subscriber silently churn, we start recovery.
export const action = async ({ request }) => {
  const { shop, payload, admin } = await authenticate.webhook(request);

  const attempt = payload?.subscription_billing_attempt || payload || {};
  const contractId =
    attempt.subscription_contract_id ||
    attempt.admin_graphql_api_subscription_contract_id ||
    payload?.admin_graphql_api_id;

  try {
    await openRecovery({
      shop,
      subscriptionContract: String(contractId),
      billingAttemptId: attempt.id ? String(attempt.id) : null,
      customerId: attempt.customer_id
        ? `gid://shopify/Customer/${attempt.customer_id}`
        : null,
      amount: Number(attempt.amount || attempt.total || 0),
      currency: attempt.currency_code || attempt.currency || "USD",
      errorCode: attempt.error_code || attempt.error_message || null,
      admin,
    });
  } catch (err) {
    console.error("[reclaim] billing-failure handler error:", err?.message);
  }

  return new Response(null, { status: 200 });
};
