import { useLoaderData } from "@remix-run/react";
import { useEffect, useState } from "react";
import {
  Page,
  Card,
  BlockStack,
  InlineStack,
  Text,
  Badge,
  Divider,
  EmptyState,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { getCancelReasonStats, getOfferPerformance } from "../models/recovery.server";
import { CANCEL_REASONS } from "../models/offers";

const REASON_LABEL = Object.fromEntries(CANCEL_REASONS.map((r) => [r.key, r.label]));
const OFFER_LABEL = {
  pause: "Pause", discount: "Discount", swap: "Plan swap",
  skip: "Skip order", frequency: "Less often", other: "Other",
};

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const [reasons, offers] = await Promise.all([
    getCancelReasonStats(session.shop),
    getOfferPerformance(session.shop),
  ]);
  return { reasons, offers };
};

// Bar that grows from 0 on mount (respects reduced motion).
function Bar({ pct, color }) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setW(pct), reduce ? 0 : 60);
    return () => clearTimeout(t);
  }, [pct]);
  return (
    <div style={{ background: "var(--p-color-bg-surface-secondary)", borderRadius: 6, height: 10, overflow: "hidden" }}>
      <div style={{ width: `${w}%`, height: "100%", background: color || "var(--p-color-bg-fill-info)", borderRadius: 6, transition: "width .7s cubic-bezier(.22,1,.36,1)" }} />
    </div>
  );
}

export default function Insights() {
  const { reasons, offers } = useLoaderData();
  const money = (n) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n || 0);

  if (!reasons.length) {
    return (
      <Page>
        <TitleBar title="Churn insights" />
        <Card>
          <EmptyState heading="No cancel reasons yet" image="">
            <p>Once subscribers start hitting cancel, Reclaim records why and which offer won them back. The patterns show up here. This is the data that tells you what to fix.</p>
          </EmptyState>
        </Card>
      </Page>
    );
  }

  const max = Math.max(1, ...reasons.map((r) => r.total));
  const topReason = reasons[0];
  const totalAttempts = reasons.reduce((s, r) => s + r.total, 0);
  const totalSaved = reasons.reduce((s, r) => s + r.saved, 0);
  const label = (k) => REASON_LABEL[k] || k;

  return (
    <Page>
      <TitleBar title="Churn insights" />
      <BlockStack gap="500">
        <Card>
          <BlockStack gap="200">
            <Text as="h3" variant="headingMd">The headline</Text>
            <Text as="p" variant="bodyLg">
              Your top reason for cancellations is{" "}
              <Text as="span" fontWeight="bold">{label(topReason.reason)}</Text>{" "}
              ({Math.round((topReason.total / totalAttempts) * 100)}% of attempts).
              Reclaim saved {totalSaved} of {totalAttempts} of them this period.
            </Text>
          </BlockStack>
        </Card>

        <Card>
          <BlockStack gap="400">
            <Text as="h3" variant="headingMd">Why subscribers try to leave</Text>
            <Divider />
            {reasons.map((r) => (
              <BlockStack gap="150" key={r.reason}>
                <InlineStack align="space-between" blockAlign="center">
                  <Text as="span" fontWeight="medium">{label(r.reason)}</Text>
                  <InlineStack gap="200" blockAlign="center">
                    <Text as="span" tone="subdued" variant="bodySm">{r.total} attempts</Text>
                    <Badge tone={r.saveRate >= 50 ? "success" : r.saveRate >= 25 ? "attention" : "critical"}>
                      {`${r.saveRate}% saved`}
                    </Badge>
                  </InlineStack>
                </InlineStack>
                <Bar pct={(r.total / max) * 100} color="var(--p-color-bg-fill-critical)" />
                {r.value > 0 && (
                  <Text as="span" tone="subdued" variant="bodySm">{money(r.value)}/mo recovered from this reason</Text>
                )}
              </BlockStack>
            ))}
          </BlockStack>
        </Card>

        {offers.length > 0 && (
          <Card>
            <BlockStack gap="400">
              <Text as="h3" variant="headingMd">Which saves actually work</Text>
              <Text as="p" tone="subdued">Save rate by offer. Double down on what wins; rethink what doesn't.</Text>
              <Divider />
              {offers.map((o) => (
                <BlockStack gap="150" key={o.offer}>
                  <InlineStack align="space-between" blockAlign="center">
                    <Text as="span" fontWeight="medium">{OFFER_LABEL[o.offer] || o.offer}</Text>
                    <InlineStack gap="200" blockAlign="center">
                      <Text as="span" tone="subdued" variant="bodySm">{o.saved} saved</Text>
                      <Badge tone={o.saveRate >= 50 ? "success" : o.saveRate >= 25 ? "attention" : "critical"}>
                        {`${o.saveRate}% win rate`}
                      </Badge>
                    </InlineStack>
                  </InlineStack>
                  <Bar pct={o.saveRate} color="var(--p-color-bg-fill-success)" />
                </BlockStack>
              ))}
            </BlockStack>
          </Card>
        )}

        <Card>
          <BlockStack gap="200">
            <Text as="h3" variant="headingMd">What to do with this</Text>
            <Text as="p" tone="subdued">
              A low save rate on a reason means your offer isn't landing for it. Reclaim already
              matches offers to reasons automatically. If "too expensive" still saves poorly, raise
              the discount; if "getting too much" saves poorly, turn on skip and less-often. Tune it all in Settings.
            </Text>
          </BlockStack>
        </Card>
      </BlockStack>
    </Page>
  );
}
