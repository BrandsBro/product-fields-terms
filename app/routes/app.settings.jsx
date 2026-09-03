import { useLoaderData, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { useState, useEffect } from "react";
import { useAppBridge } from "@shopify/app-bridge-react";
import {
  Page,
  Layout,
  Card,
  Text,
  BlockStack,
  InlineStack,
  Button,
  Divider,
  Box,
  Badge,
  Banner,
  TextField,
} from "@shopify/polaris";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const settings = await db.shopSettings.findUnique({ where: { shop } });
  return {
    settings: settings || {
      enableFormlyCart: false,
      atcText: "Add to cart",
      atcColor: "#000000",
      atcTextColor: "#ffffff",
      buyNowEnabled: true,
      buyNowText: "Buy it now",
      buyNowColor: "#5a31f4",
      buyNowTextColor: "#ffffff",
    },
  };
};

export const action = async ({ request }) => {
  console.log("settings action called");
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const formData = await request.formData();

  const data = {
    enableFormlyCart: formData.get("enableFormlyCart") === "true",
    atcText: formData.get("atcText") || "Add to cart",
    atcColor: formData.get("atcColor") || "#000000",
    atcTextColor: formData.get("atcTextColor") || "#ffffff",
    buyNowEnabled: formData.get("buyNowEnabled") === "true",
    buyNowText: formData.get("buyNowText") || "Buy it now",
    buyNowColor: formData.get("buyNowColor") || "#5a31f4",
    buyNowTextColor: formData.get("buyNowTextColor") || "#ffffff",
  };

  console.log("upserting settings for shop:", shop, "data:", JSON.stringify(data));
  await db.shopSettings.upsert({
    where: { shop },
    update: data,
    create: { shop, ...data },
  });

  return { ok: true };
};

function ColorInput({ label, value, onChange }) {
  return (
    <BlockStack gap="100">
      <Text variant="bodySm" fontWeight="medium">{label}</Text>
      <InlineStack gap="200" blockAlign="center">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{ width: "40px", height: "36px", border: "1px solid #d1d5db", borderRadius: "6px", cursor: "pointer", padding: "2px" }}
        />
        <TextField
          label=""
          labelHidden
          value={value}
          onChange={onChange}
          autoComplete="off"
          monospaced
        />
      </InlineStack>
    </BlockStack>
  );
}

function ButtonPreview({ text, color, textColor }) {
  return (
    <div style={{
      padding: "12px 20px",
      background: color,
      color: textColor,
      borderRadius: "6px",
      textAlign: "center",
      fontWeight: 600,
      fontSize: "15px",
      cursor: "default",
      maxWidth: "300px",
    }}>
      {text || "Button text"}
    </div>
  );
}

export default function Settings() {
  const { settings } = useLoaderData();
  const fetcher = useFetcher();
  const shopify = useAppBridge();

  const [enableFormlyCart, setEnableFormlyCart] = useState(settings.enableFormlyCart);
  const [atcText, setAtcText] = useState(settings.atcText);
  const [atcColor, setAtcColor] = useState(settings.atcColor);
  const [atcTextColor, setAtcTextColor] = useState(settings.atcTextColor);
  const [buyNowEnabled, setBuyNowEnabled] = useState(settings.buyNowEnabled);
  const [buyNowText, setBuyNowText] = useState(settings.buyNowText);
  const [buyNowColor, setBuyNowColor] = useState(settings.buyNowColor);
  const [buyNowTextColor, setBuyNowTextColor] = useState(settings.buyNowTextColor);

  useEffect(() => {
    if (fetcher.data?.ok && fetcher.state === "idle") {
      shopify.toast.show("Settings saved");
    }
  }, [fetcher.data, fetcher.state]);

  const handleSave = () => {
    const form = new FormData();
    form.append("enableFormlyCart", String(enableFormlyCart));
    form.append("atcText", atcText);
    form.append("atcColor", atcColor);
    form.append("atcTextColor", atcTextColor);
    form.append("buyNowEnabled", String(buyNowEnabled));
    form.append("buyNowText", buyNowText);
    form.append("buyNowColor", buyNowColor);
    form.append("buyNowTextColor", buyNowTextColor);
    fetcher.submit(form, { method: "POST" });
  };

  return (
    <Page
      title="Settings"
      subtitle="Configure how Formly's buttons appear on your storefront"
      primaryAction={{
        content: "Save settings",
        onAction: handleSave,
        loading: fetcher.state === "submitting",
      }}
    >
      <Layout>
        <Layout.Section>
          <BlockStack gap="400">

            {/* Cart mode */}
            <Card>
              <BlockStack gap="400">
                <InlineStack align="space-between" blockAlign="center">
                  <BlockStack gap="050">
                    <Text variant="headingSm" fontWeight="semibold">Formly Cart Mode</Text>
                    <Text variant="bodySm" tone="subdued">
                      Replace your theme's Add to Cart and Buy Now buttons with Formly's buttons.
                      Required fields will be enforced on every theme.
                    </Text>
                  </BlockStack>
                  <Button
                    tone={enableFormlyCart ? "critical" : "success"}
                    onClick={() => setEnableFormlyCart(!enableFormlyCart)}
                  >
                    {enableFormlyCart ? "Enabled — click to disable" : "Disabled — click to enable"}
                  </Button>
                </InlineStack>

                {!enableFormlyCart && (
                  <Banner tone="warning">
                    Cart mode is off. Required fields are enforced on most themes via fetch intercept. If required fields aren't working on your theme, enable Cart Mode.
                  </Banner>
                )}

                {enableFormlyCart && (
                  <Banner tone="success">
                    Cart mode is on. Formly's Add to Cart and Buy Now buttons are active on your storefront. Your theme's buttons are hidden.
                  </Banner>
                )}
              </BlockStack>
            </Card>

            {/* Add to Cart button */}
            <Card>
              <BlockStack gap="400">
                <Text variant="headingSm" fontWeight="semibold">Add to Cart Button</Text>
                <Divider />
                <TextField
                  label="Button text"
                  value={atcText}
                  onChange={setAtcText}
                  autoComplete="off"
                />
                <InlineStack gap="400">
                  <div style={{ flex: 1 }}>
                    <ColorInput label="Button color" value={atcColor} onChange={setAtcColor} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <ColorInput label="Text color" value={atcTextColor} onChange={setAtcTextColor} />
                  </div>
                </InlineStack>
                <BlockStack gap="100">
                  <Text variant="bodySm" tone="subdued">Preview:</Text>
                  <ButtonPreview text={atcText} color={atcColor} textColor={atcTextColor} />
                </BlockStack>
              </BlockStack>
            </Card>

            {/* Buy Now button */}
            <Card>
              <BlockStack gap="400">
                <InlineStack align="space-between" blockAlign="center">
                  <Text variant="headingSm" fontWeight="semibold">Buy Now Button</Text>
                  <Button
                    tone={buyNowEnabled ? "critical" : "success"}
                    size="slim"
                    onClick={() => setBuyNowEnabled(!buyNowEnabled)}
                  >
                    {buyNowEnabled ? "Enabled" : "Disabled"}
                  </Button>
                </InlineStack>
                <Divider />
                {!buyNowEnabled && (
                  <Banner tone="info">Buy Now button is disabled. Only Add to Cart will show.</Banner>
                )}
                <TextField
                  label="Button text"
                  value={buyNowText}
                  onChange={setBuyNowText}
                  autoComplete="off"
                  disabled={!buyNowEnabled}
                />
                <InlineStack gap="400">
                  <div style={{ flex: 1 }}>
                    <ColorInput label="Button color" value={buyNowColor} onChange={setBuyNowColor} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <ColorInput label="Text color" value={buyNowTextColor} onChange={setBuyNowTextColor} />
                  </div>
                </InlineStack>
                {buyNowEnabled && (
                  <BlockStack gap="100">
                    <Text variant="bodySm" tone="subdued">Preview:</Text>
                    <ButtonPreview text={buyNowText} color={buyNowColor} textColor={buyNowTextColor} />
                  </BlockStack>
                )}
              </BlockStack>
            </Card>

          </BlockStack>
        </Layout.Section>

        <Layout.Section variant="oneThird">
          <Card>
            <BlockStack gap="300">
              <Text variant="headingSm" fontWeight="semibold">How it works</Text>
              <Divider />
              <BlockStack gap="200">
                <Text variant="bodySm" tone="subdued">
                  <Text as="span" fontWeight="semibold">Cart Mode OFF:</Text> Formly intercepts your theme's Add to Cart button. Works on most themes. Required fields enforced via JavaScript.
                </Text>
                <Text variant="bodySm" tone="subdued">
                  <Text as="span" fontWeight="semibold">Cart Mode ON:</Text> Formly replaces your theme's Add to Cart and Buy Now buttons. Works on every theme. 100% required field enforcement.
                </Text>
                <Text variant="bodySm" tone="subdued">
                  Button styles only apply when Cart Mode is ON.
                </Text>
              </BlockStack>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
