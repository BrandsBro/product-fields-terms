import { useLoaderData, useNavigate, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { useState } from "react";
import {
  Page,
  Layout,
  Card,
  Text,
  EmptyState,
  Badge,
  InlineStack,
  BlockStack,
  Button,
  Box,
  InlineGrid,
  Icon,
  Divider,
  Checkbox,
  Banner,
  Modal,
} from "@shopify/polaris";
import {
  ListBulletedIcon,
  CheckCircleIcon,
  XCircleIcon,
  PlusCircleIcon,
  ChevronRightIcon,
  NoteIcon,
  ProductIcon,
  OrderIcon,
  DeleteIcon,
} from "@shopify/polaris-icons";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const groups = await db.fieldGroup.findMany({
    where: { shop },
    include: { fields: true },
    orderBy: { createdAt: "desc" },
  });
  return { groups };
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "bulkDelete") {
    const ids = formData.getAll("ids");
    await db.fieldGroup.deleteMany({ where: { id: { in: ids }, shop } });
  }

  if (intent === "quickDelete") {
    const id = formData.get("id");
    await db.fieldGroup.deleteMany({ where: { id, shop } });
  }

  if (intent === "quickToggle") {
    const id = formData.get("id");
    const group = await db.fieldGroup.findFirst({ where: { id, shop } });
    if (group) {
      await db.fieldGroup.update({ where: { id }, data: { isActive: !group.isActive } });
    }
  }

  return { ok: true };
};

function StatCard({ label, value, subtitle, icon, bgColor, iconColor }) {
  return (
    <Card>
      <BlockStack gap="300">
        <InlineStack align="space-between" blockAlign="start">
          <BlockStack gap="050">
            <Text variant="bodySm" tone="subdued">{label}</Text>
            <Text variant="heading2xl" as="p" fontWeight="bold">{value}</Text>
          </BlockStack>
          <div style={{
            background: bgColor,
            borderRadius: "10px",
            padding: "8px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}>
            <Icon source={icon} tone={iconColor} />
          </div>
        </InlineStack>
        <Text variant="bodySm" tone="subdued">{subtitle}</Text>
      </BlockStack>
    </Card>
  );
}

function targetingLabel(group) {
  if (!group.productId) return "All products";
  if (group.productId === "none") return "Hidden from all";
  const ids = group.productId.split(",").filter(Boolean);
  const isCollection = ids[0]?.includes("Collection");
  return `${ids.length} ${isCollection ? "collection" : "product"}${ids.length !== 1 ? "s" : ""}`;
}

function targetingBadgeTone(group) {
  if (!group.productId) return "success";
  if (group.productId === "none") return "critical";
  return "info";
}

export default function Index() {
  const { groups } = useLoaderData();
  const navigate = useNavigate();
  const fetcher = useFetcher();
  const [selected, setSelected] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null); // { id, name }
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const totalFields = groups.reduce((acc, g) => acc + g.fields.length, 0);
  const activeGroups = groups.filter((g) => g.isActive).length;
  const inactiveGroups = groups.filter((g) => !g.isActive).length;

  const toggleSelect = (id) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );

  const toggleAll = () =>
    setSelected(selected.length === groups.length ? [] : groups.map((g) => g.id));

  const handleBulkDelete = () => {
    const form = new FormData();
    form.append("intent", "bulkDelete");
    selected.forEach((id) => form.append("ids", id));
    fetcher.submit(form, { method: "POST" });
    setSelected([]);
    setBulkDeleteOpen(false);
  };

  const handleQuickDelete = (id) => {
    const form = new FormData();
    form.append("intent", "quickDelete");
    form.append("id", id);
    fetcher.submit(form, { method: "POST" });
    setDeleteTarget(null);
  };

  const handleQuickToggle = (e, id) => {
    e.stopPropagation();
    const form = new FormData();
    form.append("intent", "quickToggle");
    form.append("id", id);
    fetcher.submit(form, { method: "POST" });
  };

  return (
    <Page
      title="Formly"
      subtitle="Collect custom information from customers on your product pages"
      primaryAction={{
        content: "Create field group",
        icon: PlusCircleIcon,
        onAction: () => navigate("/app/groups/new"),
      }}
    >
      <Layout>
        {/* Stats */}
        <Layout.Section>
          <InlineGrid columns={3} gap="400">
            <StatCard
              label="Total Groups"
              value={groups.length}
              subtitle={`${totalFields} field${totalFields !== 1 ? "s" : ""} configured`}
              icon={ListBulletedIcon}
              bgColor="#f0f0f0"
              iconColor="base"
            />
            <StatCard
              label="Active Groups"
              value={activeGroups}
              subtitle="Showing on your storefront"
              icon={CheckCircleIcon}
              bgColor="#e3f9e5"
              iconColor="success"
            />
            <StatCard
              label="Inactive Groups"
              value={inactiveGroups}
              subtitle="Hidden from storefront"
              icon={XCircleIcon}
              bgColor="#fff4f4"
              iconColor="critical"
            />
          </InlineGrid>
        </Layout.Section>

        {/* Bulk action banner */}
        {selected.length > 0 && (
          <Layout.Section>
            <Banner tone="warning">
              <InlineStack align="space-between" blockAlign="center">
                <Text>{selected.length} group{selected.length !== 1 ? "s" : ""} selected</Text>
                <Button
                  tone="critical"
                  icon={DeleteIcon}
                  onClick={() => setBulkDeleteOpen(true)}
                  size="slim"
                >
                  Delete selected
                </Button>
              </InlineStack>
            </Banner>
          </Layout.Section>
        )}

        {/* Field Groups */}
        <Layout.Section>
          <Card padding="0">
            <Box
              paddingInline="400"
              paddingBlock="300"
              borderBlockEndWidth="025"
              borderColor="border"
            >
              <InlineStack align="space-between" blockAlign="center">
                <InlineStack gap="300" blockAlign="center">
                  {groups.length > 0 && (
                    <Checkbox
                      label=""
                      labelHidden
                      checked={selected.length === groups.length && groups.length > 0}
                      onChange={toggleAll}
                    />
                  )}
                  <Text variant="headingSm" fontWeight="semibold">
                    Field Groups{" "}
                    {groups.length > 0 && (
                      <Text as="span" tone="subdued">({groups.length})</Text>
                    )}
                  </Text>
                </InlineStack>
                <Button
                  variant="plain"
                  icon={PlusCircleIcon}
                  onClick={() => navigate("/app/groups/new")}
                >
                  New group
                </Button>
              </InlineStack>
            </Box>

            {groups.length === 0 ? (
              <Box padding="800">
                <EmptyState
                  heading="No field groups yet"
                  action={{
                    content: "Create your first group",
                    onAction: () => navigate("/app/groups/new"),
                  }}
                  image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
                >
                  <p>Field groups let you add custom inputs like engraving text, gift options, or agreement checkboxes to your product pages.</p>
                </EmptyState>
              </Box>
            ) : (
              <BlockStack>
                {groups.map((group, index) => (
                  <div key={group.id}>
                    <Box
                      paddingInline="400"
                      paddingBlock="300"
                      background={selected.includes(group.id) ? "bg-surface-selected" : undefined}
                    >
                      <InlineStack align="space-between" blockAlign="center" wrap={false}>
                        {/* Left — clickable to open */}
                        <InlineStack
                          gap="300"
                          blockAlign="center"
                          wrap={false}
                          onClick={() => navigate(`/app/groups/${group.id}`)}
                          style={{ flex: 1, minWidth: 0, cursor: "pointer" }}
                        >
                          <div onClick={(e) => e.stopPropagation()}>
                            <Checkbox
                              label=""
                              labelHidden
                              checked={selected.includes(group.id)}
                              onChange={() => toggleSelect(group.id)}
                            />
                          </div>
                          <div style={{
                            background: group.isActive ? "#e3f9e5" : "#f0f0f0",
                            borderRadius: "8px",
                            padding: "8px",
                            display: "flex",
                            flexShrink: 0,
                          }}>
                            <Icon
                              source={ListBulletedIcon}
                              tone={group.isActive ? "success" : "subdued"}
                            />
                          </div>
                          <BlockStack gap="050">
                            <InlineStack gap="200" blockAlign="center">
                              <Text variant="bodyMd" fontWeight="semibold">{group.name}</Text>
                              <Badge tone={group.isActive ? "success" : "enabled"}>
                                {group.isActive ? "Active" : "Inactive"}
                              </Badge>
                            </InlineStack>
                            <InlineStack gap="150" blockAlign="center">
                              <Text tone="subdued" variant="bodySm">
                                {group.fields.length} field{group.fields.length !== 1 ? "s" : ""}
                              </Text>
                              <Text tone="subdued" variant="bodySm">·</Text>
                              <Badge tone={targetingBadgeTone(group)} size="small">
                                {targetingLabel(group)}
                              </Badge>
                            </InlineStack>
                          </BlockStack>
                        </InlineStack>

                        {/* Right — action buttons */}
                        <InlineStack gap="200" blockAlign="center" wrap={false}>
                          <Button
                            size="slim"
                            tone={group.isActive ? "critical" : "success"}
                            onClick={(e) => handleQuickToggle(e, group.id)}
                          >
                            {group.isActive ? "Deactivate" : "Activate"}
                          </Button>
                          <Button
                            size="slim"
                            tone="critical"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget({ id: group.id, name: group.name });
                            }}
                          >
                            Delete
                          </Button>
                          <Button
                            variant="plain"
                            icon={ChevronRightIcon}
                            onClick={() => navigate(`/app/groups/${group.id}`)}
                            accessibilityLabel={`Manage ${group.name}`}
                          />
                        </InlineStack>
                      </InlineStack>
                    </Box>
                    {index < groups.length - 1 && <Divider />}
                  </div>
                ))}
              </BlockStack>
            )}
          </Card>
        </Layout.Section>

        {/* How it works */}
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <BlockStack gap="050">
                <Text variant="headingSm" fontWeight="semibold">How it works</Text>
                <Text variant="bodySm" tone="subdued">Set up custom fields for your products in 3 easy steps</Text>
              </BlockStack>
              <Divider />
              <InlineGrid columns={3} gap="500">
                {[
                  { num: "1", icon: NoteIcon, title: "Create a field group", desc: "Give your group a name and choose which products it applies to.", color: "#e8f5e9" },
                  { num: "2", icon: ProductIcon, title: "Add custom fields", desc: "Add text inputs, dropdowns, checkboxes, or agreement fields.", color: "#e3f2fd" },
                  { num: "3", icon: OrderIcon, title: "See it in orders", desc: "Customer answers appear as line item properties in every order.", color: "#fce4ec" },
                ].map((step) => (
                  <div key={step.num} style={{ background: step.color, borderRadius: "12px", padding: "16px" }}>
                    <BlockStack gap="300">
                      <div style={{ background: "white", borderRadius: "50%", width: "32px", height: "32px", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "700", fontSize: "14px" }}>
                        {step.num}
                      </div>
                      <BlockStack gap="100">
                        <Text variant="bodyMd" fontWeight="semibold">{step.title}</Text>
                        <Text variant="bodySm" tone="subdued">{step.desc}</Text>
                      </BlockStack>
                    </BlockStack>
                  </div>
                ))}
              </InlineGrid>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>

      {/* Single delete modal */}
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete field group"
        primaryAction={{
          content: "Delete",
          destructive: true,
          onAction: () => handleQuickDelete(deleteTarget.id),
        }}
        secondaryActions={[{ content: "Cancel", onAction: () => setDeleteTarget(null) }]}
      >
        <Modal.Section>
          <Text>
            Are you sure you want to delete <Text as="span" fontWeight="bold">"{deleteTarget?.name}"</Text>? This will remove all fields inside it and cannot be undone.
          </Text>
        </Modal.Section>
      </Modal>

      {/* Bulk delete modal */}
      <Modal
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        title={`Delete ${selected.length} group${selected.length !== 1 ? "s" : ""}`}
        primaryAction={{
          content: "Delete all selected",
          destructive: true,
          onAction: handleBulkDelete,
        }}
        secondaryActions={[{ content: "Cancel", onAction: () => setBulkDeleteOpen(false) }]}
      >
        <Modal.Section>
          <Text>
            This will permanently delete {selected.length} group{selected.length !== 1 ? "s" : ""} and all their fields. This cannot be undone.
          </Text>
        </Modal.Section>
      </Modal>
    </Page>
  );
}
