import { useLoaderData } from "@remix-run/react";
import {
  Page,
  Card,
  BlockStack,
  InlineStack,
  Text,
  Badge,
  Box,
  Divider,
  EmptyState,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { getCancelReasonStats } from "../models/recovery.server";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  return { reasons: await getCancelReasonStats(session.shop) };
};

function Bar({ pct, tone }) {
  const colors = {
    danger: "var(--p-color-bg-fill-critical)",
    success: "var(--p-color-bg-fill-success)",
    info: "var(--p-color-bg-fill-info)",
  };
  return (
    <div style={{ background: "var(--p-color-bg-surface-secondary)", borderRadius: 6, height: 10, overflow: "hidden" }}>
      <div style={{ width: `${pct}%`, height: "100%", background: colors[tone] || colors.info, borderRadius: 6, transition: "width .4s" }} />
    </div>
  );
}

export default function Insights() {
  const { reasons } = useLoaderData();
  const max = Math.max(1, ...reasons.map((r) => r.total));
  const money = (n) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n || 0);

  if (!reasons.length) {
    return (
      <Page>
        <TitleBar title="Churn insights" />
        <Card>
          <EmptyState heading="No cancel reasons yet" image="">
            <p>Once subscribers start hitting cancel, Reclaim records why and shows you the patterns here. This is the data that tells you what to fix.</p>
          </EmptyState>
        </Card>
      </Page>
    );
  }

  const topReason = reasons[0];
  const totalAttempts = reasons.reduce((s, r) => s + r.total, 0);
  const totalSaved = reasons.reduce((s, r) => s + r.saved, 0);

  return (
    <Page>
      <TitleBar title="Churn insights" />
      <BlockStack gap="500">
        <Card>
          <BlockStack gap="200">
            <Text as="h3" variant="headingMd">The headline</Text>
            <Text as="p" variant="bodyLg">
              Your top reason for cancellations is{" "}
              <Text as="span" fontWeight="bold">{topReason.reason}</Text>{" "}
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
                  <Text as="span" fontWeight="medium">{r.reason}</Text>
                  <InlineStack gap="200" blockAlign="center">
                    <Text as="span" tone="subdued" variant="bodySm">{r.total} attempts</Text>
                    <Badge tone={r.saveRate >= 50 ? "success" : r.saveRate >= 25 ? "attention" : "critical"}>
                      {`${r.saveRate}% saved`}
                    </Badge>
                  </InlineStack>
                </InlineStack>
                <Bar pct={(r.total / max) * 100} tone="danger" />
                {r.value > 0 && (
                  <Text as="span" tone="subdued" variant="bodySm">
                    {money(r.value)}/mo recovered from this reason
                  </Text>
                )}
              </BlockStack>
            ))}
          </BlockStack>
        </Card>

        <Card>
          <BlockStack gap="200">
            <Text as="h3" variant="headingMd">What to do with this</Text>
            <Text as="p" tone="subdued">
              A low save rate on a reason means your current offer isn't landing for it.
              If "too expensive" saves poorly, raise the discount for that path. If "taking
              a break" saves poorly, make the pause more prominent. Tune offers in Settings.
            </Text>
          </BlockStack>
        </Card>
      </BlockStack>
    </Page>
  );
}
