import { authenticate } from "../shopify.server";
import { resolveSave, recordWinbackSent } from "../models/recovery.server";
import { getSettings } from "../models/settings.server";
import { sendWinbackEmail } from "../lib/email.server";

// Fires when a subscription contract changes status. If a contract we tried to
// save ends up cancelled, mark the save attempt as lost and (optionally) send a
// win-back offer email.
export const action = async ({ request }) => {
  const { shop, payload, admin } = await authenticate.webhook(request);

  const contractId = payload?.admin_graphql_api_id || payload?.id;
  const status = (payload?.status || "").toUpperCase();
  const customerId = payload?.customer_id
    ? `gid://shopify/Customer/${payload.customer_id}`
    : payload?.customer?.admin_graphql_api_id || null;

  try {
    if (contractId && status === "CANCELLED") {
      await resolveSave({ shop, subscriptionContract: String(contractId), outcome: "lost" });

      // Win-back: email a return offer, exactly once per cancelled contract.
      const settings = await getSettings(shop);
      if (settings.winbackEnabled && customerId && admin) {
        const shouldSend = await recordWinbackSent({ shop, subscriptionContract: String(contractId) });
        if (shouldSend) {
          await sendWinbackEmail({
            shop,
            admin,
            customerId,
            percent: settings.winbackPercent,
            brandColor: settings.brandColor,
          });
        }
      }
    }
  } catch (err) {
    console.error("[reclaim] contract-update handler error:", err?.message);
  }

  return new Response(null, { status: 200 });
};
