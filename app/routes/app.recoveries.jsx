import { useLoaderData } from "@remix-run/react";
import { Page, Card, IndexTable, Text, Badge, BlockStack } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { getRecentEvents } from "../models/recovery.server";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  return getRecentEvents(session.shop);
};

const toneFor = (outcome) =>
  ({ saved: "success", recovered: "success", lost: "critical", recovering: "attention", shown: "info" }[outcome] || "info");

export default function Recoveries() {
  const { saves, retries } = useLoaderData();
  const money = (n) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n || 0);

  return (
    <Page>
      <TitleBar title="Recoveries" />
      <BlockStack gap="500">
        <Card padding="0">
          <IndexTable
            resourceName={{ singular: "save", plural: "saves" }}
            itemCount={saves.length}
            selectable={false}
            headings={[{ title: "Cancel saves" }, { title: "Offer" }, { title: "Value" }, { title: "Outcome" }]}
          >
            {saves.map((e, i) => (
              <IndexTable.Row id={e.id} key={e.id} position={i}>
                <IndexTable.Cell>
                  <Text as="span" variant="bodySm" tone="subdued">{new Date(e.createdAt).toLocaleDateString()}</Text>
                </IndexTable.Cell>
                <IndexTable.Cell>{e.offerShown || "—"}</IndexTable.Cell>
                <IndexTable.Cell>{money(e.monthlyValue)}/mo</IndexTable.Cell>
                <IndexTable.Cell><Badge tone={toneFor(e.outcome)}>{e.outcome}</Badge></IndexTable.Cell>
              </IndexTable.Row>
            ))}
          </IndexTable>
        </Card>

        <Card padding="0">
          <IndexTable
            resourceName={{ singular: "retry", plural: "retries" }}
            itemCount={retries.length}
            selectable={false}
            headings={[{ title: "Payment recoveries" }, { title: "Amount" }, { title: "Attempts" }, { title: "Status" }]}
          >
            {retries.map((r, i) => (
              <IndexTable.Row id={r.id} key={r.id} position={i}>
                <IndexTable.Cell>
                  <Text as="span" variant="bodySm" tone="subdued">{new Date(r.createdAt).toLocaleDateString()}</Text>
                </IndexTable.Cell>
                <IndexTable.Cell>{money(r.amount)}</IndexTable.Cell>
                <IndexTable.Cell>{r.attemptsMade}/{r.maxAttempts}</IndexTable.Cell>
                <IndexTable.Cell><Badge tone={toneFor(r.status)}>{r.status}</Badge></IndexTable.Cell>
              </IndexTable.Row>
            ))}
          </IndexTable>
        </Card>
      </BlockStack>
    </Page>
  );
}
