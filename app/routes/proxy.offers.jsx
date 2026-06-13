import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { getSettings } from "../models/settings.server";
import { recordOfferShown, resolveSave } from "../models/recovery.server";
import {
  pauseContract,
  applyRetentionDiscount,
  swapPlan,
  skipNextCycle,
  changeFrequency,
} from "../models/saveActions.server";
import { offersForReason, CANCEL_REASONS } from "../models/offers";

// GET /apps/reclaim/offers?contract=...&value=...&reason=...
// The storefront / customer account calls this the moment a subscriber clicks
// "cancel". We pick the best save offers for their reason and log that we showed them.
export const loader = async ({ request }) => {
  const { session } = await authenticate.public.appProxy(request);
  const shop = session?.shop;
  if (!shop) return json({ error: "no shop" }, { status: 401 });

  const url = new URL(request.url);
  const contract = url.searchParams.get("contract");
  const value = Number(url.searchParams.get("value") || 0);
  const reason = url.searchParams.get("reason");
  const settings = await getSettings(shop);

  const offers = offersForReason(settings, reason, 3);

  if (contract && offers.length) {
    await recordOfferShown({
      shop,
      subscriptionContract: contract,
      monthlyValue: value,
      currency: settings.currency,
      offerShown: offers[0].type,
      cancelReason: reason || null,
    });
  }

  return json({
    offers,
    reasons: CANCEL_REASONS,
    currency: settings.currency,
    brandColor: settings.brandColor,
    headline: settings.saveHeadline,
  });
};

// POST /apps/reclaim/offers  { contract, action, value }
// action ∈ "pause"|"discount"|"swap"|"skip"|"frequency"|"cancel"
export const action = async ({ request }) => {
  const { session, admin } = await authenticate.public.appProxy(request);
  const shop = session?.shop;
  if (!shop) return json({ error: "no shop" }, { status: 401 });

  const form = await request.formData();
  const contract = form.get("contract");
  const chosen = form.get("action");
  const value = Number(form.get("value") || 0);

  if (chosen === "cancel") {
    await resolveSave({ shop, subscriptionContract: contract, outcome: "lost" });
    return json({ ok: true, saved: false });
  }

  const settings = await getSettings(shop);
  let result = { ok: false, errors: [] };

  try {
    if (!admin || !contract) {
      result = { ok: false, errors: [{ message: "missing admin or contract" }] };
    } else if (chosen === "pause") {
      result = await pauseContract(admin, contract);
    } else if (chosen === "skip") {
      result = await skipNextCycle(admin, contract);
    } else if (chosen === "frequency") {
      result = await changeFrequency(admin, contract, settings.frequencyTargetDays);
    } else if (chosen === "swap" && settings.swapVariantId) {
      result = await swapPlan(admin, contract, settings.swapVariantId, settings.swapSellingPlanId);
    } else if (chosen === "discount" || chosen === "swap") {
      // Discount, or swap with no target configured: lower the price on the current plan.
      result = await applyRetentionDiscount(
        admin,
        contract,
        settings.discountPercent,
        chosen === "swap" ? "Reclaim plan switch" : "Reclaim stay offer",
      );
    }
  } catch (err) {
    console.error("[reclaim] save action failed:", err?.message);
    result = { ok: false, errors: [{ message: err?.message }] };
  }

  await resolveSave({
    shop,
    subscriptionContract: contract,
    outcome: result.ok ? "saved" : "lost",
    offerAccepted: result.ok ? chosen : null,
  });

  return json({ ok: true, saved: result.ok, value, errors: result.errors });
};
