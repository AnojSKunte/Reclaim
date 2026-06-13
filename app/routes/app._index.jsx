import { useLoaderData } from "@remix-run/react";
import { useEffect, useRef, useState } from "react";
import {
  Page,
  Layout,
  Card,
  Text,
  BlockStack,
  InlineGrid,
  InlineStack,
  Box,
  Badge,
  Icon,
} from "@shopify/polaris";
import { CheckCircleIcon } from "@shopify/polaris-icons";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { getRecoveryMetrics, getRecoveryTrend } from "../models/recovery.server";
import { getSettings } from "../models/settings.server";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const [metrics, trend, settings] = await Promise.all([
    getRecoveryMetrics(session.shop),
    getRecoveryTrend(session.shop, 14),
    getSettings(session.shop),
  ]);
  return { metrics, trend, settings, shop: session.shop };
};

// Animate a number from 0 to target with an ease-out curve (respects reduced motion).
function useCountUp(target, duration = 1100) {
  const [val, setVal] = useState(0);
  const raf = useRef();
  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !target) { setVal(target || 0); return; }
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(target * eased);
      if (t < 1) raf.current = requestAnimationFrame(tick);
      else setVal(target);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, duration]);
  return val;
}

function Stat({ label, value, format, tone, sub }) {
  const animated = useCountUp(value);
  const fmt = format || ((n) => Math.round(n).toLocaleString());
  return (
    <Card>
      <BlockStack gap="100">
        <Text as="span" variant="bodySm" tone="subdued">{label}</Text>
        <Text as="p" variant="heading2xl" tone={tone}>{fmt(animated)}</Text>
        {sub ? <Text as="span" variant="bodySm" tone="subdued">{sub}</Text> : null}
      </BlockStack>
    </Card>
  );
}

function TrendChart({ trend }) {
  const w = 640, h = 140, pad = 8;
  const max = Math.max(1, ...trend.map((d) => d.amount));
  const step = trend.length > 1 ? (w - pad * 2) / (trend.length - 1) : 0;
  const pts = trend.map((d, i) => {
    const x = pad + i * step;
    const y = h - pad - (d.amount / max) * (h - pad * 2);
    return [x, y];
  });
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${h - pad} L${pts[0][0].toFixed(1)} ${h - pad} Z`;
  const total = trend.reduce((s, d) => s + d.amount, 0);
  const money = (n) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n || 0);

  return (
    <Card>
      <BlockStack gap="300">
        <InlineStack align="space-between" blockAlign="center">
          <Text as="h3" variant="headingMd">Recovered revenue, last 14 days</Text>
          <Text as="span" variant="headingMd" tone="success">{money(total)}</Text>
        </InlineStack>
        <Box>
          <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label="Recovered revenue trend">
            <defs>
              <linearGradient id="rcArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--p-color-bg-fill-success)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--p-color-bg-fill-success)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <style>{`@keyframes rcDraw{to{stroke-dashoffset:0}}@keyframes rcAreaIn{from{opacity:0}to{opacity:1}}@media(prefers-reduced-motion:reduce){.rc-line{stroke-dashoffset:0!important;animation:none!important}}`}</style>
            <path d={area} fill="url(#rcArea)" style={{ animation: "rcAreaIn 1s ease .3s both" }} />
            <path className="rc-line" d={line} fill="none" stroke="var(--p-color-bg-fill-success)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" pathLength="1" style={{ strokeDasharray: 1, strokeDashoffset: 1, animation: "rcDraw 1.3s cubic-bezier(.22,1,.36,1) .15s forwards" }} />
          </svg>
        </Box>
      </BlockStack>
    </Card>
  );
}

function OnboardingItem({ done, title, body }) {
  return (
    <InlineStack gap="300" blockAlign="start" wrap={false}>
      <Box>
        {done ? (
          <Icon source={CheckCircleIcon} tone="success" />
        ) : (
          <span style={{ display: "inline-block", width: 18, height: 18, borderRadius: "50%", border: "2px solid var(--p-color-border)", boxSizing: "border-box" }} />
        )}
      </Box>
      <BlockStack gap="050">
        <Text as="span" fontWeight="medium" textDecorationLine={done ? "line-through" : undefined}>{title}</Text>
        <Text as="span" variant="bodySm" tone="subdued">{body}</Text>
      </BlockStack>
    </InlineStack>
  );
}

export default function Dashboard() {
  const { metrics, trend, settings } = useLoaderData();
  const money = (n) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n || 0);
  const offersOn = settings.offerPause || settings.offerSwap || settings.offerDiscount;
  const hasActivity = metrics.offersShown > 0 || metrics.paymentsRecovered > 0;

  return (
    <Page>
      <TitleBar title="Reclaim" />
      <BlockStack gap="500">
        <InlineStack gap="200" align="start" blockAlign="center">
          <Text as="h2" variant="headingLg">Recovered this month</Text>
          <Badge tone="success">Live</Badge>
        </InlineStack>

        <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="400">
          <Stat label="Revenue recovered" value={metrics.recoveredRevenue} format={money} tone="success" />
          <Stat label="Subscribers saved" value={metrics.subscribersSaved} />
          <Stat label="Save rate" value={metrics.saveRate} format={(n) => `${Math.round(n)}%`} sub={`${metrics.offersShown} cancels intercepted`} />
          <Stat label="Payments recovered" value={metrics.paymentsRecovered} sub={`${metrics.pendingRecoveries} in progress`} />
        </InlineGrid>

        <TrendChart trend={trend} />

        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="300">
                <Text as="h3" variant="headingMd">Breakdown</Text>
                <InlineGrid columns={{ xs: 1, sm: 2 }} gap="400">
                  <BlockStack gap="100">
                    <Text as="span" tone="subdued" variant="bodySm">Saved subscription value (MRR)</Text>
                    <Text as="span" variant="headingMd">{money(metrics.savedMrr)}</Text>
                  </BlockStack>
                  <BlockStack gap="100">
                    <Text as="span" tone="subdued" variant="bodySm">Recovered failed payments</Text>
                    <Text as="span" variant="headingMd">{money(metrics.recoveredPaymentAmount)}</Text>
                  </BlockStack>
                </InlineGrid>
              </BlockStack>
            </Card>
          </Layout.Section>
          <Layout.Section variant="oneThird">
            <Card>
              <BlockStack gap="300">
                <Text as="h3" variant="headingMd">Setup</Text>
                <OnboardingItem done title="App installed" body="Reclaim is connected to your store." />
                <OnboardingItem done={offersOn} title="Save offers on" body="Turn on pause, swap, or discount in Settings." />
                <OnboardingItem done={hasActivity} title="Intercept live" body="Add the cancel-intercept block to your subscription portal." />
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
