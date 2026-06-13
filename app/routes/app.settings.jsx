import { useLoaderData, useSubmit, useNavigation } from "@remix-run/react";
import { useState, useCallback } from "react";
import {
  Page,
  Card,
  BlockStack,
  Checkbox,
  TextField,
  Button,
  Text,
  InlineGrid,
  Badge,
  InlineStack,
  Box,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { getSettings, saveSettings } from "../models/settings.server";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  return { settings: await getSettings(session.shop) };
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const clean = (v) => (v && v !== "null" && v !== "undefined" ? v : "");
  await saveSettings(session.shop, {
    offerPause: form.get("offerPause") === "true",
    offerSwap: form.get("offerSwap") === "true",
    offerDiscount: form.get("offerDiscount") === "true",
    offerSkip: form.get("offerSkip") === "true",
    offerFrequency: form.get("offerFrequency") === "true",
    discountPercent: form.get("discountPercent"),
    pauseMaxCycles: form.get("pauseMaxCycles"),
    frequencyTargetDays: form.get("frequencyTargetDays"),
    swapVariantId: clean(form.get("swapVariantId")),
    swapSellingPlanId: clean(form.get("swapSellingPlanId")),
    winbackEnabled: form.get("winbackEnabled") === "true",
    winbackPercent: form.get("winbackPercent"),
    brandColor: clean(form.get("brandColor")),
    saveHeadline: clean(form.get("saveHeadline")),
    retryEnabled: form.get("retryEnabled") === "true",
    retrySchedule: form.get("retrySchedule"),
    dunningEmail: form.get("dunningEmail") === "true",
  });
  return { ok: true };
};

export default function Settings() {
  const { settings } = useLoaderData();
  const submit = useSubmit();
  const nav = useNavigation();
  const [s, setS] = useState(settings);
  const set = useCallback((k) => (v) => setS((p) => ({ ...p, [k]: v })), []);

  const onSave = () => {
    const fd = new FormData();
    Object.entries(s).forEach(([k, v]) => fd.append(k, String(v)));
    submit(fd, { method: "post" });
  };

  const activeOffers = [
    s.offerPause && "Pause",
    s.offerSkip && "Skip",
    s.offerFrequency && "Less often",
    s.offerDiscount && "Discount",
    s.offerSwap && "Swap",
  ].filter(Boolean);

  return (
    <Page>
      <TitleBar title="Settings" />
      <BlockStack gap="500">
        <Card>
          <BlockStack gap="300">
            <InlineStack align="space-between" blockAlign="center">
              <Text as="h3" variant="headingMd">Save offers</Text>
              <Badge tone={activeOffers.length ? "success" : "critical"}>
                {activeOffers.length ? `${activeOffers.length} active` : "None active"}
              </Badge>
            </InlineStack>
            <Text as="p" tone="subdued">
              Shown when a subscriber tries to cancel. Reclaim automatically picks the best
              offers for each cancel reason, so turn on as many as make sense for your store.
            </Text>
            <Checkbox label="Pause instead of cancel" helpText="Best for: taking a break." checked={s.offerPause} onChange={set("offerPause")} />
            <Checkbox label="Skip the next order" helpText="Best for: too much product on hand." checked={s.offerSkip} onChange={set("offerSkip")} />
            <Checkbox label="Get it less often (change frequency)" helpText="Best for: receiving it too often." checked={s.offerFrequency} onChange={set("offerFrequency")} />
            <Checkbox label="Discount to stay" helpText="Best for: price-sensitive cancels." checked={s.offerDiscount} onChange={set("offerDiscount")} />
            <Checkbox label="Switch to a cheaper plan" helpText="Best for: wants the product, not the price." checked={s.offerSwap} onChange={set("offerSwap")} />
            <InlineGrid columns={{ xs: 1, sm: 3 }} gap="400">
              <TextField label="Discount %" type="number" value={String(s.discountPercent)} onChange={set("discountPercent")} autoComplete="off" />
              <TextField label="Max pause cycles" type="number" value={String(s.pauseMaxCycles)} onChange={set("pauseMaxCycles")} autoComplete="off" />
              <TextField label="'Less often' target (days)" type="number" value={String(s.frequencyTargetDays)} onChange={set("frequencyTargetDays")} autoComplete="off" />
            </InlineGrid>
            <Text as="p" tone="subdued">Optional: to make "swap" move subscribers to a real cheaper plan (not just a discount), paste the target IDs. Leave blank to fall back to a discount.</Text>
            <InlineGrid columns={{ xs: 1, sm: 2 }} gap="400">
              <TextField label="Swap target variant ID" value={s.swapVariantId ?? ""} onChange={set("swapVariantId")} placeholder="gid://shopify/ProductVariant/..." autoComplete="off" />
              <TextField label="Swap target selling plan ID" value={s.swapSellingPlanId ?? ""} onChange={set("swapSellingPlanId")} placeholder="gid://shopify/SellingPlan/..." autoComplete="off" />
            </InlineGrid>
          </BlockStack>
        </Card>

        <Card>
          <BlockStack gap="300">
            <Text as="h3" variant="headingMd">Cancel experience</Text>
            <Text as="p" tone="subdued">How the save offer looks to your customers.</Text>
            <InlineGrid columns={{ xs: 1, sm: 2 }} gap="400">
              <TextField label="Headline" value={s.saveHeadline ?? ""} onChange={set("saveHeadline")} placeholder="Before you go" autoComplete="off" />
              <BlockStack gap="100">
                <Text as="span" variant="bodyMd">Brand color</Text>
                <InlineStack gap="200" blockAlign="center">
                  <input type="color" value={s.brandColor || "#127A45"} onChange={(e) => set("brandColor")(e.target.value)} style={{ width: 44, height: 36, border: "1px solid #ddd", borderRadius: 8, background: "none", cursor: "pointer" }} aria-label="Brand color" />
                  <Box width="120px"><TextField labelHidden label="Brand color hex" value={s.brandColor ?? ""} onChange={set("brandColor")} autoComplete="off" /></Box>
                </InlineStack>
              </BlockStack>
            </InlineGrid>
          </BlockStack>
        </Card>

        <Card>
          <BlockStack gap="300">
            <Text as="h3" variant="headingMd">Failed payment recovery</Text>
            <Checkbox label="Automatically retry failed payments" checked={s.retryEnabled} onChange={set("retryEnabled")} />
            <Checkbox label="Email the customer to update their card" checked={s.dunningEmail} onChange={set("dunningEmail")} />
            <TextField label="Retry schedule (days after failure)" value={String(s.retrySchedule)} onChange={set("retrySchedule")} helpText="Comma-separated, e.g. 1,3,5,7" autoComplete="off" />
          </BlockStack>
        </Card>

        <Card>
          <BlockStack gap="300">
            <Text as="h3" variant="headingMd">Win-back</Text>
            <Text as="p" tone="subdued">When a subscriber cancels anyway, email them an offer to come back.</Text>
            <Checkbox label="Send a win-back email after a cancel" checked={s.winbackEnabled} onChange={set("winbackEnabled")} />
            <Box width="160px">
              <TextField label="Win-back discount %" type="number" value={String(s.winbackPercent)} onChange={set("winbackPercent")} autoComplete="off" />
            </Box>
          </BlockStack>
        </Card>

        <Button variant="primary" size="large" loading={nav.state === "submitting"} onClick={onSave}>
          Save settings
        </Button>
      </BlockStack>
    </Page>
  );
}
