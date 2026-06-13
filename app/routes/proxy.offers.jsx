import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { getSettings } from "../models/settings.server";
import { recordOfferShown, resolveSave } from "../models/recovery.server";
import { pauseContract, applyRetentionDiscount, swapPlan } from "../models/saveActions.server";

// GET /apps/reclaim/offers?contract=...&value=...
// The storefront / customer account calls this the moment a subscriber clicks
// "cancel". We decide which save offer to show and log that we showed it.
export const loader = async ({ request }) => {
  const { session } = await authenticate.public.appProxy(request);
  const shop = session?.shop;
  if (!shop) return json({ error: "no shop" }, { status: 401 });

  const url = new URL(request.url);
  const contract = url.searchParams.get("contract");
  const value = Number(url.searchParams.get("value") || 0);
  const reason = url.searchParams.get("reason");
  const settings = await getSettings(shop);

  const offers = [];
  if (settings.offerPause)
    offers.push({ type: "pause", label: `Pause for ${settings.pauseMaxCycles} cycle(s) instead` });
  if (settings.offerSwap)
    offers.push({ type: "swap", label: "Switch to a cheaper plan" });
  if (settings.offerDiscount)
    offers.push({ type: "discount", label: `Stay for ${settings.discountPercent}% off` });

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

  return json({ offers, currency: settings.currency });
};

// POST /apps/reclaim/offers  { contract, action: "pause"|"swap"|"discount"|"cancel", value }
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
    } else if (chosen === "swap" && settings.swapVariantId) {
      // True plan swap: move the subscriber to the merchant's configured cheaper plan.
      result = await swapPlan(
        admin,
        contract,
        settings.swapVariantId,
        settings.swapSellingPlanId,
      );
    } else if (chosen === "discount" || chosen === "swap") {
      // Discount, or swap with no target configured: keep the subscriber by lowering
      // the price on their current plan (safe fallback).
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
  });

  return json({ ok: true, saved: result.ok, value, errors: result.errors });
};
