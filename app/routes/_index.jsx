import { redirect } from "@remix-run/node";
import { Form, useLoaderData } from "@remix-run/react";
import { login } from "../shopify.server";

export const loader = async ({ request }) => {
  const url = new URL(request.url);
  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }
  return { showForm: Boolean(login) };
};

export default function Index() {
  const { showForm } = useLoaderData();
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 480, margin: "80px auto", padding: 24 }}>
      <h1 style={{ marginBottom: 8 }}>Reclaim</h1>
      <p style={{ color: "#566860", marginBottom: 24 }}>
        Subscription retention for Shopify. Catch cancels, recover failed payments.
      </p>
      {showForm && (
        <Form method="post" action="/auth/login">
          <label style={{ display: "block", marginBottom: 8 }}>
            Shop domain
            <input type="text" name="shop" placeholder="my-store.myshopify.com"
              style={{ display: "block", width: "100%", padding: 10, marginTop: 4 }} />
          </label>
          <button type="submit" style={{ padding: "10px 18px", marginTop: 8 }}>Install</button>
        </Form>
      )}
    </div>
  );
}
