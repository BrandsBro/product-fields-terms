import { useState } from "react";
import { Form, useActionData, useLoaderData } from "react-router";
import { login } from "../../shopify.server";
import { loginErrorMessage } from "./error.server";

export const loader = async ({ request }) => {
  const errors = loginErrorMessage(await login(request));

  return { errors };
};

export const action = async ({ request }) => {
  const errors = loginErrorMessage(await login(request));

  return {
    errors,
  };
};

export default function Auth() {
  const loaderData = useLoaderData();
  const actionData = useActionData();
  const [shop, setShop] = useState("");
  const { errors } = actionData || loaderData;

  return (
    <main style={{ maxWidth: 420, margin: "80px auto", padding: 24, fontFamily: "sans-serif" }}>
      <h1>Log in to Formly</h1>
        <Form method="post">
          <label htmlFor="shop-domain">Shop domain</label>
            <input
              id="shop-domain"
              type="text"
              name="shop"
              placeholder="example.myshopify.com"
              value={shop}
              onChange={(e) => setShop(e.currentTarget.value)}
              autoComplete="url"
              required
              aria-invalid={Boolean(errors.shop)}
              aria-describedby="shop-domain-help"
              style={{ display: "block", width: "100%", padding: 12, margin: "8px 0 16px", boxSizing: "border-box" }}
            />
            <p id="shop-domain-help" role={errors.shop ? "alert" : undefined}>
              {errors.shop || "Enter your store’s myshopify.com domain."}
            </p>
            <button type="submit" style={{ padding: "10px 20px" }}>Log in</button>
        </Form>
    </main>
  );
}
