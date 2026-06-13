import { json } from "@remix-run/node";
import { unauthenticated } from "../shopify.server";
import { dueRetries, retryCharge } from "../models/dunning.server";

// GET /api/cron-retries?token=CRON_SECRET
// Re-attempts charges for recoveries whose retry time has arrived.
// Protect it with CRON_SECRET and trigger it every hour from your host's scheduler.
export const loader = async ({ request }) => {
  const url = new URL(request.url);
  if (url.searchParams.get("token") !== process.env.CRON_SECRET) {
    return json({ error: "unauthorized" }, { status: 401 });
  }

  const due = await dueRetries(50);
  let attempted = 0;

  for (const r of due) {
    try {
      const { admin } = await unauthenticated.admin(r.shop);
      await retryCharge({ admin, subscriptionContractId: r.subscriptionContract });
      attempted++;
    } catch (err) {
      console.error("[reclaim] retry failed for", r.shop, err?.message);
    }
  }

  return json({ due: due.length, attempted });
};
