import { useState, useEffect } from "react";
import { useNavigate, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import {
  Page,
  Layout,
  Card,
  TextField,
  Button,
  InlineStack,
  BlockStack,
  Text,
  Box,
  Icon,
  Divider,
  Badge,
} from "@shopify/polaris";
import {
  NoteIcon,
  ProductIcon,
  GlobeIcon,
} from "@shopify/polaris-icons";

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const formData = await request.formData();
  const name = formData.get("name");
  const group = await db.fieldGroup.create({
    data: { shop, name, productId: null },
  });
  return { group };
};

const EXAMPLES = [
  { label: "Custom Engraving", desc: "Collect engraving text" },
  { label: "Gift Options", desc: "Gift wrap or messages" },
  { label: "Terms & Conditions", desc: "Agreement before purchase" },
  { label: "Size & Fit Info", desc: "Measurements or preferences" },
  { label: "Personalization", desc: "Names, dates, custom text" },
  { label: "Upload Instructions", desc: "File or image notes" },
];

export default function NewGroup() {
  const fetcher = useFetcher();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const isLoading = fetcher.state === "submitting";

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.group?.id) {
      navigate(`/app/groups/${fetcher.data.group.id}`);
    }
  }, [fetcher.data, fetcher.state]);

  const handleSave = () => {
    if (!name.trim()) return;
    const form = new FormData();
    form.append("name", name.trim());
    fetcher.submit(form, { method: "POST", action: "/app/groups/new" });
  };

  return (
    <Page
      title="Create field group"
      subtitle="A field group contains one or more custom fields shown on your product page"
      backAction={{ content: "Field Groups", onAction: () => navigate("/app") }}
    >
      <Layout>
        <Layout.Section>
          <BlockStack gap="400">

            {/* Main form */}
            <Card>
              <BlockStack gap="400">
                <BlockStack gap="100">
                  <Text variant="headingSm" fontWeight="semibold">Group name</Text>
                  <Text variant="bodySm" tone="subdued">For your reference only — customers won't see this.</Text>
                </BlockStack>
                <TextField
                  label="Group name"
                  labelHidden
                  value={name}
                  onChange={setName}
                  placeholder="e.g. Custom Engraving, Terms & Conditions"
                  autoComplete="off"
                  autoFocus
                  size="large"
                  onKeyDown={(e) => { if (e.key === "Enter") handleSave(); }}
                />

                {/* Example chips */}
                <BlockStack gap="200">
                  <Text variant="bodySm" tone="subdued">Or pick an example:</Text>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                    {EXAMPLES.map((ex) => (
                      <div
                        key={ex.label}
                        onClick={() => setName(ex.label)}
                        style={{
                          padding: "6px 14px",
                          borderRadius: "20px",
                          cursor: "pointer",
                          fontSize: "13px",
                          fontWeight: 500,
                          border: name === ex.label ? "2px solid #008060" : "2px solid #e1e3e5",
                          background: name === ex.label ? "#e3f9e5" : "#f6f6f7",
                          color: name === ex.label ? "#008060" : "#202223",
                          transition: "all 0.15s",
                        }}
                      >
                        {ex.label}
                      </div>
                    ))}
                  </div>
                </BlockStack>

                <Divider />

                <InlineStack gap="200">
                  <Button
                    variant="primary"
                    onClick={handleSave}
                    loading={isLoading}
                    disabled={!name.trim()}
                  >
                    Save and add fields →
                  </Button>
                  <Button onClick={() => navigate("/app")}>
                    Cancel
                  </Button>
                </InlineStack>
              </BlockStack>
            </Card>

            {/* How it works — compact */}
            <Card>
              <BlockStack gap="300">
                <Text variant="headingSm" fontWeight="semibold">How field groups work</Text>
                <Divider />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
                  {[
                    { icon: NoteIcon, title: "Name your group", desc: "Give it a clear internal name." },
                    { icon: ProductIcon, title: "Add fields", desc: "Text, dropdowns, checkboxes." },
                    { icon: GlobeIcon, title: "Assign products", desc: "All products or specific ones." },
                  ].map((item, i) => (
                    <div key={i} style={{ background: "#f9fafb", borderRadius: "10px", padding: "14px" }}>
                      <BlockStack gap="200">
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <div style={{
                            background: "#e3f2fd", borderRadius: "6px", padding: "6px", display: "flex",
                          }}>
                            <Icon source={item.icon} tone="info" />
                          </div>
                          <Text variant="bodySm" fontWeight="semibold">{item.title}</Text>
                        </div>
                        <Text variant="bodySm" tone="subdued">{item.desc}</Text>
                      </BlockStack>
                    </div>
                  ))}
                </div>
              </BlockStack>
            </Card>

          </BlockStack>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
