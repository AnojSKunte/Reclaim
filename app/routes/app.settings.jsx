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
  // Treat "null"/"undefined"/empty (from String(null)) as no value.
  const clean = (v) => (v && v !== "null" && v !== "undefined" ? v : "");
  await saveSettings(session.shop, {
    offerPause: form.get("offerPause") === "true",
    offerSwap: form.get("offerSwap") === "true",
    offerDiscount: form.get("offerDiscount") === "true",
    discountPercent: form.get("discountPercent"),
    pauseMaxCycles: form.get("pauseMaxCycles"),
    swapVariantId: clean(form.get("swapVariantId")),
    swapSellingPlanId: clean(form.get("swapSellingPlanId")),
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

  return (
    <Page>
      <TitleBar title="Settings" />
      <BlockStack gap="500">
        <Card>
          <BlockStack gap="300">
            <Text as="h3" variant="headingMd">Save offers</Text>
            <Text as="p" tone="subdued">Shown when a subscriber tries to cancel.</Text>
            <Checkbox label="Offer to pause instead of cancel" checked={s.offerPause} onChange={set("offerPause")} />
            <Checkbox label="Offer a cheaper plan (swap)" checked={s.offerSwap} onChange={set("offerSwap")} />
            <Checkbox label="Offer a discount to stay" checked={s.offerDiscount} onChange={set("offerDiscount")} />
            <InlineGrid columns={{ xs: 1, sm: 2 }} gap="400">
              <TextField label="Discount %" type="number" value={String(s.discountPercent)} onChange={set("discountPercent")} autoComplete="off" />
              <TextField label="Max pause cycles" type="number" value={String(s.pauseMaxCycles)} onChange={set("pauseMaxCycles")} autoComplete="off" />
            </InlineGrid>
            <Text as="p" tone="subdued">Optional: to make "swap" move subscribers to a real cheaper plan (not just a discount), paste the target variant and selling plan IDs. Leave blank to fall back to a discount.</Text>
            <InlineGrid columns={{ xs: 1, sm: 2 }} gap="400">
              <TextField label="Swap target variant ID" value={s.swapVariantId ?? ""} onChange={set("swapVariantId")} placeholder="gid://shopify/ProductVariant/..." autoComplete="off" />
              <TextField label="Swap target selling plan ID" value={s.swapSellingPlanId ?? ""} onChange={set("swapSellingPlanId")} placeholder="gid://shopify/SellingPlan/..." autoComplete="off" />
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

        <Button variant="primary" loading={nav.state === "submitting"} onClick={onSave}>
          Save settings
        </Button>
      </BlockStack>
    </Page>
  );
}
