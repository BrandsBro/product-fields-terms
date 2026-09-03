import { useState, useEffect } from "react";
import { useLoaderData, useFetcher, useNavigate, redirect } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { useAppBridge } from "@shopify/app-bridge-react";
import {
  Page,
  Layout,
  Card,
  Text,
  Button,
  EmptyState,
  Badge,
  InlineStack,
  BlockStack,
  TextField,
  Select,
  Modal,
  Banner,
  Box,
  Divider,
  Icon,
  InlineGrid,
  Tooltip,
} from "@shopify/polaris";
import {
  TextIcon,
  SelectIcon,
  CheckboxIcon,
  LockIcon,
  PlusCircleIcon,
  DeleteIcon,
  EditIcon,
  DragHandleIcon,
  DuplicateIcon,
  CheckIcon,
  XIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from "@shopify/polaris-icons";

export const loader = async ({ request, params }) => {
  const { session, admin } = await authenticate.admin(request);
  const shop = session.shop;
  const group = await db.fieldGroup.findFirst({
    where: { id: params.id, shop },
    include: {
      fields: { include: { options: { orderBy: { order: "asc" } } }, orderBy: { order: "asc" } },
    },
  });
  if (!group) throw new Response("Not Found", { status: 404 });

  let targetItems = [];
  let targetType = null;

  if (group.productId) {
    const ids = group.productId.split(",").map((id) => id.trim()).filter(Boolean);
    if (ids.length > 0) {
      targetType = ids[0].includes("Collection") ? "collection" : "product";
      try {
        const response = await admin.graphql(
          `#graphql
          query getNodes($ids: [ID!]!) {
            nodes(ids: $ids) {
              ... on Product { id title }
              ... on Collection { id title }
            }
          }`,
          { variables: { ids } }
        );
        const data = await response.json();
        targetItems = (data?.data?.nodes || []).filter(Boolean);
      } catch (e) {
        targetItems = [];
      }
    }
  }

  return { group, targetItems, targetType };
};

export const action = async ({ request, params }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "addField") {
    const count = await db.field.count({ where: { groupId: params.id } });
    await db.field.create({
      data: {
        groupId: params.id,
        label: formData.get("label"),
        type: formData.get("type"),
        required: false,
        placeholder: formData.get("placeholder") || null,
        order: count,
      },
    });
  }

  if (intent === "deleteField") {
    await db.field.delete({ where: { id: formData.get("fieldId") } });
  }

  if (intent === "toggleRequired") {
    const field = await db.field.findUnique({ where: { id: formData.get("fieldId") } });
    if (field) await db.field.update({ where: { id: field.id }, data: { required: !field.required } });
  }

  if (intent === "editLabel") {
    await db.field.update({
      where: { id: formData.get("fieldId") },
      data: { label: formData.get("label") },
    });
  }

  if (intent === "copyField") {
    const field = await db.field.findUnique({ where: { id: formData.get("fieldId") }, include: { options: true } });
    if (field) {
      const count = await db.field.count({ where: { groupId: params.id } });
      const newField = await db.field.create({
        data: {
          groupId: params.id,
          label: field.label + " (copy)",
          type: field.type,
          required: field.required,
          placeholder: field.placeholder,
          order: count,
        },
      });
      if (field.options.length > 0) {
        await db.fieldOption.createMany({
          data: field.options.map((o, i) => ({ fieldId: newField.id, label: o.label, order: i })),
        });
      }
    }
  }

  if (intent === "toggleActive") {
    const group = await db.fieldGroup.findFirst({ where: { id: params.id, shop } });
    await db.fieldGroup.update({ where: { id: params.id }, data: { isActive: !group.isActive } });
  }

  if (intent === "setProduct") {
    const productId = formData.get("productId") || null;
    await db.fieldGroup.update({ where: { id: params.id }, data: { productId } });
  }

  if (intent === "reorderFields") {
    const ids = formData.getAll("ids");
    await Promise.all(ids.map((id, index) => db.field.update({ where: { id }, data: { order: index } })));
  }

  if (intent === "deleteGroup") {
    await db.fieldGroup.delete({ where: { id: params.id } });
    return redirect("/app");
  }

  if (intent === "addOption") {
    const fieldId = formData.get("fieldId");
    const count = await db.fieldOption.count({ where: { fieldId } });
    await db.fieldOption.create({
      data: { fieldId, label: formData.get("label"), order: count },
    });
  }

  if (intent === "deleteOption") {
    await db.fieldOption.delete({ where: { id: formData.get("optionId") } });
  }

  if (intent === "reorderOptions") {
    const ids = formData.getAll("ids");
    await Promise.all(ids.map((id, index) => db.fieldOption.update({ where: { id }, data: { order: index } })));
  }

  return { ok: true, intent: formData.get("intent") };
};

const FIELD_TYPES = [
  { label: "Text input", value: "TEXT" },
  { label: "Dropdown", value: "DROPDOWN" },
  { label: "Checkbox", value: "CHECKBOX" },
];

const FIELD_TYPE_LABELS = {
  TEXT: "Text input",
  DROPDOWN: "Dropdown",
  CHECKBOX: "Checkbox",
  AGREEMENT: "Agreement (required checkbox)",
};

const FIELD_ICONS = { TEXT: TextIcon, DROPDOWN: SelectIcon, CHECKBOX: CheckboxIcon, AGREEMENT: LockIcon };
const FIELD_COLORS = { TEXT: "#e3f2fd", DROPDOWN: "#e8f5e9", CHECKBOX: "#fce4ec", AGREEMENT: "#fff3e0" };
const FIELD_TONE = { TEXT: "info", DROPDOWN: "success", CHECKBOX: "critical", AGREEMENT: "warning" };

function FieldPreview({ field, options }) {
  const baseInput = {
    width: "100%", padding: "6px 10px", borderRadius: "6px",
    border: "1px solid #c9cccf", fontSize: "13px", background: "#fff", boxSizing: "border-box",
  };
  return (
    <div style={{ marginBottom: "12px" }}>
      <div style={{ fontSize: "13px", fontWeight: 600, marginBottom: "4px", color: "#202223" }}>
        {field.label}
        {field.required && <span style={{ color: "#d72c0d", marginLeft: "3px" }}>*</span>}
      </div>
      {field.type === "TEXT" && (
        <input style={baseInput} placeholder={field.placeholder || "Enter text..."} />
      )}
      {field.type === "DROPDOWN" && (
        <select style={{ ...baseInput, appearance: "auto" }}>
          <option>Select an option</option>
          {(options || []).map((o, i) => <option key={o.id || i}>{o.label}</option>)}
        </select>
      )}
      {(field.type === "CHECKBOX" || field.type === "AGREEMENT") && (
        <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
          <input type="checkbox" disabled style={{ width: "16px", height: "16px" }} />
          <span>{field.label}</span>
        </label>
      )}
    </div>
  );
}

function InlineOptionsPanel({ field, options, onAdd, onDelete, onReorder }) {
  const [optionLabel, setOptionLabel] = useState("");
  const [dragIndex, setDragIndex] = useState(null);
  const [localOptions, setLocalOptions] = useState(options);

  useEffect(() => { setLocalOptions(options); }, [options]);

  const addOption = () => {
    if (!optionLabel.trim()) return;
    onAdd(field.id, optionLabel.trim());
    setOptionLabel("");
  };

  const handleDragStart = (index) => setDragIndex(index);
  const handleDragOver = (e, index) => {
    e.preventDefault();
    if (dragIndex === null || dragIndex === index) return;
    const newOptions = [...localOptions];
    const dragged = newOptions.splice(dragIndex, 1)[0];
    newOptions.splice(index, 0, dragged);
    setLocalOptions(newOptions);
    setDragIndex(index);
  };
  const handleDragEnd = () => {
    setDragIndex(null);
    onReorder(field.id, localOptions);
  };

  return (
    <Box background="bg-surface-secondary" paddingInline="400" paddingBlock="300" borderBlockStartWidth="025" borderColor="border">
      <BlockStack gap="300">
        <Text variant="bodySm" fontWeight="semibold" tone="subdued">DROPDOWN OPTIONS</Text>

        {localOptions.length > 0 && (
          <BlockStack gap="0">
            {localOptions.map((option, index) => (
              <div
                key={option.id}
                draggable
                onDragStart={() => handleDragStart(index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDragEnd={handleDragEnd}
                style={{
                  display: "flex", alignItems: "center", gap: "8px",
                  padding: "6px 0",
                  background: dragIndex === index ? "#f1f2f3" : "transparent",
                  cursor: "grab",
                }}
              >
                <span style={{ color: "#8c9196", display: "flex", flexShrink: 0 }}>
                  <Icon source={DragHandleIcon} />
                </span>
                <div style={{
                  width: "22px", height: "22px", borderRadius: "50%",
                  background: "#e1e3e5", display: "flex", alignItems: "center",
                  justifyContent: "center", fontSize: "11px", fontWeight: 600,
                  color: "#6d7175", flexShrink: 0,
                }}>
                  {index + 1}
                </div>
                <Text variant="bodySm" as="span">{option.label}</Text>
                <div style={{ marginLeft: "auto" }}>
                  <Button icon={DeleteIcon} tone="critical" variant="plain" size="slim" onClick={() => onDelete(field.id, option.id)} accessibilityLabel="Delete option" />
                </div>
              </div>
            ))}
          </BlockStack>
        )}

        <InlineStack gap="200" blockAlign="end">
          <div style={{ flex: 1 }}>
            <TextField
              label="New option"
              labelHidden
              value={optionLabel}
              onChange={setOptionLabel}
              placeholder="e.g. Red, Blue, Large..."
              autoComplete="off"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOption(); } }}
            />
          </div>
          <Button size="slim" variant="primary" icon={PlusCircleIcon} onClick={addOption} disabled={!optionLabel.trim()}>
            Add
          </Button>
        </InlineStack>

        {localOptions.length === 0 && (
          <Text variant="bodySm" tone="subdued">No options yet. Add some above.</Text>
        )}
      </BlockStack>
    </Box>
  );
}

export default function GroupDetail() {
  const { group, targetItems, targetType } = useLoaderData();
  const fetcher = useFetcher();
  const navigate = useNavigate();
  const shopify = useAppBridge();

  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [dragFieldIndex, setDragFieldIndex] = useState(null);
  const [fieldList, setFieldList] = useState(group.fields);
  const [label, setLabel] = useState("");
  const [type, setType] = useState("TEXT");
  const [placeholder, setPlaceholder] = useState("");
  const [editingFieldId, setEditingFieldId] = useState(null);
  const [editingLabel, setEditingLabel] = useState("");
  const [expandedOptions, setExpandedOptions] = useState({});
  const [deleteFieldTarget, setDeleteFieldTarget] = useState(null);
  // Lifted options state: { [fieldId]: option[] }
  const [fieldOptions, setFieldOptions] = useState(() => {
    const map = {};
    group.fields.forEach((f) => { map[f.id] = f.options || []; });
    return map;
  });

  const isSubmitting = fetcher.state === "submitting";

  useEffect(() => {
    if (dragFieldIndex === null) {
      setFieldList(group.fields);
      // Merge loader options into fieldOptions (keep optimistic adds)
      setFieldOptions((prev) => {
        const next = { ...prev };
        group.fields.forEach((f) => {
          // Only update if loader has more/different options (avoid wiping optimistic)
          if (!prev[f.id] || f.options.length >= prev[f.id].filter(o => !o.id.startsWith("temp-")).length) {
            next[f.id] = f.options || [];
          }
        });
        return next;
      });
    }
  }, [group.fields]);

  useEffect(() => {
    if (fetcher.data?.ok && fetcher.state === "idle") {
      const intent = fetcher.data.intent;
      if (intent === "addField") shopify.toast.show("Field added");
      else if (intent === "deleteField") shopify.toast.show("Field deleted");
      else if (intent === "toggleActive") shopify.toast.show("Group status updated");
      else if (intent === "toggleRequired") shopify.toast.show("Field updated");
      else if (intent === "editLabel") shopify.toast.show("Label saved");
      else if (intent === "copyField") shopify.toast.show("Field duplicated");
      else if (intent === "addOption") shopify.toast.show("Option added");
      else if (intent === "deleteOption") shopify.toast.show("Option deleted");
      else if (intent === "setProduct") shopify.toast.show("Targeting updated");
      else if (intent === "reorderFields") shopify.toast.show("Order saved");
      setShowModal(false);
      setLabel("");
      setType("TEXT");
      setPlaceholder("");
    }
  }, [fetcher.data, fetcher.state]);

  const handleAddOption = (fieldId, label) => {
    const temp = { id: "temp-" + Date.now(), label, order: (fieldOptions[fieldId] || []).length };
    setFieldOptions((prev) => ({ ...prev, [fieldId]: [...(prev[fieldId] || []), temp] }));
    const form = new FormData();
    form.append("intent", "addOption");
    form.append("fieldId", fieldId);
    form.append("label", label);
    fetcher.submit(form, { method: "POST" });
  };

  const handleDeleteOption = (fieldId, optionId) => {
    setFieldOptions((prev) => ({ ...prev, [fieldId]: (prev[fieldId] || []).filter((o) => o.id !== optionId) }));
    const form = new FormData();
    form.append("intent", "deleteOption");
    form.append("optionId", optionId);
    fetcher.submit(form, { method: "POST" });
  };

  const handleReorderOptions = (fieldId, newOptions) => {
    setFieldOptions((prev) => ({ ...prev, [fieldId]: newOptions }));
    const form = new FormData();
    form.append("intent", "reorderOptions");
    newOptions.forEach((o) => form.append("ids", o.id));
    fetcher.submit(form, { method: "POST" });
  };

  const handleFieldDragStart = (index) => setDragFieldIndex(index);
  const handleFieldDragOver = (e, index) => {
    e.preventDefault();
    if (dragFieldIndex === null || dragFieldIndex === index) return;
    const newFields = [...fieldList];
    const dragged = newFields.splice(dragFieldIndex, 1)[0];
    newFields.splice(index, 0, dragged);
    setFieldList(newFields);
    setDragFieldIndex(index);
  };
  const handleFieldDragEnd = () => {
    setDragFieldIndex(null);
    const form = new FormData();
    form.append("intent", "reorderFields");
    fieldList.forEach((f) => form.append("ids", f.id));
    fetcher.submit(form, { method: "POST" });
  };

  const submitField = () => {
    if (!label.trim()) return;
    const form = new FormData();
    form.append("intent", "addField");
    form.append("label", label);
    form.append("type", type);
    form.append("placeholder", placeholder);
    fetcher.submit(form, { method: "POST" });
  };
  const deleteField = (fieldId) => { setDeleteFieldTarget(fieldId); };
  const confirmDeleteField = () => {
    const form = new FormData();
    form.append("intent", "deleteField");
    form.append("fieldId", deleteFieldTarget);
    fetcher.submit(form, { method: "POST" });
    setDeleteFieldTarget(null);
  };





  };

  const toggleRequired = (fieldId) => {
    const form = new FormData();
    form.append("intent", "toggleRequired");
    form.append("fieldId", fieldId);
    fetcher.submit(form, { method: "POST" });
  };

  const startEdit = (field) => { setEditingFieldId(field.id); setEditingLabel(field.label); };
  const saveEdit = (fieldId) => {
    if (!editingLabel.trim()) { setEditingFieldId(null); return; }
    const form = new FormData();
    form.append("intent", "editLabel");
    form.append("fieldId", fieldId);
    form.append("label", editingLabel);
    fetcher.submit(form, { method: "POST" });
    setEditingFieldId(null);
  };

  const copyField = (fieldId) => {
    const form = new FormData();
    form.append("intent", "copyField");
    form.append("fieldId", fieldId);
    fetcher.submit(form, { method: "POST" });
  };

  const toggleActive = () => {
    const form = new FormData();
    form.append("intent", "toggleActive");
    fetcher.submit(form, { method: "POST" });
  };

  const deleteGroup = () => {
    const form = new FormData();
    form.append("intent", "deleteGroup");
    fetcher.submit(form, { method: "POST" });
  };

  const pickProduct = async () => {
    const selected = await shopify.resourcePicker({ type: "product", multiple: true });
    if (selected?.length > 0) {
      const form = new FormData();
      form.append("intent", "setProduct");
      form.append("productId", selected.map((p) => p.id).join(","));
      fetcher.submit(form, { method: "POST" });
    }
  };

  const pickCollection = async () => {
    const selected = await shopify.resourcePicker({ type: "collection", multiple: true });
    if (selected?.length > 0) {
      const form = new FormData();
      form.append("intent", "setProduct");
      form.append("productId", selected.map((c) => c.id).join(","));
      fetcher.submit(form, { method: "POST" });
    }
  };

  const removeProduct = () => {
    const form = new FormData();
    form.append("intent", "setProduct");
    form.append("productId", "");
    fetcher.submit(form, { method: "POST" });
  };

  const hideFromAll = () => {
    const form = new FormData();
    form.append("intent", "setProduct");
    form.append("productId", "none");
    fetcher.submit(form, { method: "POST" });
  };

  const toggleOptionsExpanded = (fieldId) => {
    setExpandedOptions((prev) => ({ ...prev, [fieldId]: !prev[fieldId] }));
  };

  return (
    <Page
      title={group.name}
      backAction={{ content: "Field Groups", onAction: () => navigate("/app") }}
      titleMetadata={
        <Badge tone={group.isActive ? "success" : "enabled"}>
          {group.isActive ? "Active" : "Inactive"}
        </Badge>
      }
      primaryAction={{ content: "Add field", icon: PlusCircleIcon, onAction: () => setShowModal(true) }}
      secondaryActions={[
        { content: group.isActive ? "Deactivate" : "Activate", onAction: toggleActive },
        { content: "Delete group", destructive: true, icon: DeleteIcon, onAction: () => setShowDeleteModal(true) },
      ]}
    >
      <Layout>
        {!group.isActive && (
          <Layout.Section>
            <Banner tone="warning" title="This group is inactive" action={{ content: "Activate now", onAction: toggleActive }}>
              Fields in this group are hidden from your storefront.
            </Banner>
          </Layout.Section>
        )}

        {/* Stats */}
        <Layout.Section>
          <InlineGrid columns={3} gap="400">
            {[
              { label: "Total Fields", value: group.fields.length, subtitle: "In this group" },
              {
                label: "Applies to",
                value: targetItems.length > 0 ? `${targetItems.length} ${targetType === "collection" ? "Collection" : "Product"}${targetItems.length !== 1 ? "s" : ""}` : group.productId === "none" ? "None" : "All",
                subtitle: targetItems.length > 0 ? `Specific ${targetType}${targetItems.length !== 1 ? "s" : ""}` : group.productId === "none" ? "Hidden from all products" : "All products",
              },
              { label: "Status", value: group.isActive ? "Active" : "Inactive", subtitle: group.isActive ? "Showing on storefront" : "Hidden from storefront" },
            ].map((stat) => (
              <Card key={stat.label}>
                <BlockStack gap="100">
                  <Text variant="bodySm" tone="subdued">{stat.label}</Text>
                  <Text variant="headingLg" fontWeight="bold">{stat.value}</Text>
                  <Text variant="bodySm" tone="subdued">{stat.subtitle}</Text>
                </BlockStack>
              </Card>
            ))}
          </InlineGrid>
        </Layout.Section>

        {/* Product Targeting */}
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <BlockStack gap="050">
                <Text variant="headingSm" fontWeight="semibold">Product targeting</Text>
                <Text variant="bodySm" tone="subdued">Choose which products show these fields.</Text>
              </BlockStack>
              <Divider />
              {group.productId === "none" ? (
                <InlineStack align="space-between" blockAlign="center">
                  <InlineStack gap="200" blockAlign="center">
                    <Badge tone="critical">Hidden from all products</Badge>
                    <Text variant="bodySm" tone="subdued">Fields won't show on any product page</Text>
                  </InlineStack>
                  <Button size="slim" onClick={removeProduct}>Show on all products</Button>
                </InlineStack>
              ) : targetItems.length > 0 ? (
                <BlockStack gap="300">
                  <InlineStack align="space-between" blockAlign="start">
                    <BlockStack gap="200">
                      <Badge tone={targetType === "collection" ? "warning" : "info"}>
                        {targetType === "collection" ? "Specific collections" : "Specific products"} ({targetItems.length})
                      </Badge>
                      <InlineStack gap="150" wrap>
                        {targetItems.map((item) => (
                          <Box key={item.id} background="bg-surface-secondary" borderRadius="200" paddingInline="300" paddingBlock="100">
                            <InlineStack gap="100" blockAlign="center">
                              <Text variant="bodySm" fontWeight="medium">{item.title}</Text>
                              <div
                                style={{ cursor: "pointer", color: "#666", fontWeight: "bold", lineHeight: 1 }}
                                onClick={() => {
                                  const remaining = group.productId.split(",").map((id) => id.trim()).filter((id) => id !== item.id).join(",");
                                  const form = new FormData();
                                  form.append("intent", "setProduct");
                                  form.append("productId", remaining);
                                  fetcher.submit(form, { method: "POST" });
                                }}
                              >×</div>
                            </InlineStack>
                          </Box>
                        ))}
                      </InlineStack>
                    </BlockStack>
                    <InlineStack gap="200">
                      {targetType === "collection" ? (
                        <Button size="slim" onClick={pickCollection}>Change collections</Button>
                      ) : (
                        <Button size="slim" onClick={pickProduct}>Change products</Button>
                      )}
                      <Button size="slim" onClick={removeProduct}>Show on all</Button>
                      <Button size="slim" tone="critical" onClick={hideFromAll}>Hide from all</Button>
                    </InlineStack>
                  </InlineStack>
                </BlockStack>
              ) : (
                <BlockStack gap="300">
                  <InlineStack gap="200" blockAlign="center">
                    <Badge tone="success">All products</Badge>
                    <Text variant="bodySm" tone="subdued">Fields show on every product page</Text>
                  </InlineStack>
                  <InlineStack gap="200">
                    <Button size="slim" onClick={pickProduct}>Limit to specific products</Button>
                    <Button size="slim" onClick={pickCollection}>Limit to collections</Button>
                    <Button size="slim" tone="critical" onClick={hideFromAll}>Hide from all products</Button>
                  </InlineStack>
                </BlockStack>
              )}
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* Fields + Preview */}
        <Layout.Section>
          <InlineGrid columns={{ xs: 1, md: "2fr 1fr" }} gap="400">

            <Card padding="0">
              <Box paddingInline="400" paddingBlock="300" borderBlockEndWidth="025" borderColor="border">
                <InlineStack align="space-between" blockAlign="center">
                  <BlockStack gap="050">
                    <Text variant="headingSm" fontWeight="semibold">Fields</Text>
                    <Text variant="bodySm" tone="subdued">
                      {group.fields.length} field{group.fields.length !== 1 ? "s" : ""} — drag to reorder
                    </Text>
                  </BlockStack>
                  <Button variant="primary" icon={PlusCircleIcon} onClick={() => setShowModal(true)} size="slim">
                    Add field
                  </Button>
                </InlineStack>
              </Box>

              {fieldList.length === 0 ? (
                <Box padding="800">
                  <EmptyState
                    heading="No fields yet"
                    action={{ content: "Add your first field", onAction: () => setShowModal(true) }}
                    image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
                  >
                    <p>Add text inputs, dropdowns, or checkboxes to collect info from customers.</p>
                  </EmptyState>
                </Box>
              ) : (
                <BlockStack>
                  {fieldList.map((field, index) => (
                    <div
                      key={field.id}
                      draggable
                      onDragStart={() => handleFieldDragStart(index)}
                      onDragOver={(e) => handleFieldDragOver(e, index)}
                      onDragEnd={handleFieldDragEnd}
                    >
                      <Box
                        paddingInline="400"
                        paddingBlock="300"
                        background={dragFieldIndex === index ? "bg-surface-secondary" : undefined}
                      >
                        <InlineStack align="space-between" blockAlign="center" wrap={false}>
                          <InlineStack gap="300" blockAlign="center" wrap={false}>
                            <div style={{ color: "#8c9196", display: "flex", cursor: "grab", flexShrink: 0 }}>
                              <Icon source={DragHandleIcon} />
                            </div>
                            <div style={{ background: FIELD_COLORS[field.type], borderRadius: "8px", padding: "8px", display: "flex", flexShrink: 0 }}>
                              <Icon source={FIELD_ICONS[field.type]} />
                            </div>
                            <BlockStack gap="050">
                              {editingFieldId === field.id ? (
                                <InlineStack gap="100" blockAlign="center">
                                  <div style={{ minWidth: "160px" }}>
                                    <TextField
                                      value={editingLabel}
                                      onChange={setEditingLabel}
                                      autoComplete="off"
                                      autoFocus
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") saveEdit(field.id);
                                        if (e.key === "Escape") setEditingFieldId(null);
                                      }}
                                    />
                                  </div>
                                  <Button size="slim" icon={CheckIcon} onClick={() => saveEdit(field.id)} />
                                  <Button size="slim" icon={XIcon} onClick={() => setEditingFieldId(null)} />
                                </InlineStack>
                              ) : (
                                <Text variant="bodyMd" fontWeight="semibold">{field.label}</Text>
                              )}
                              <InlineStack gap="200" blockAlign="center">
                                <Badge tone={FIELD_TONE[field.type]}>{FIELD_TYPE_LABELS[field.type]}</Badge>
                                {field.required && <Badge tone="attention">Required</Badge>}
                                {field.type === "DROPDOWN" && (
                                  <Text variant="bodySm" tone="subdued">
                                    {(fieldOptions[field.id] || []).length} option{(fieldOptions[field.id] || []).length !== 1 ? "s" : ""}
                                  </Text>
                                )}
                              </InlineStack>
                            </BlockStack>
                          </InlineStack>

                          <InlineStack gap="100" wrap={false}>
                            <Tooltip content={field.required ? "Click to make optional" : "Click to make required"}>
                              <Button
                                size="slim"
                                tone={field.required ? "critical" : undefined}
                                onClick={() => toggleRequired(field.id)}
                              >
                                {field.required ? "Make optional" : "Make required"}
                              </Button>
                            </Tooltip>
                            {field.type === "DROPDOWN" && (
                              <Button
                                size="slim"
                                icon={expandedOptions[field.id] ? ChevronUpIcon : ChevronDownIcon}
                                onClick={() => toggleOptionsExpanded(field.id)}
                              >
                                Options
                              </Button>
                            )}
                            <Tooltip content="Edit label">
                              <Button size="slim" icon={EditIcon} onClick={() => startEdit(field)} />
                            </Tooltip>
                            <Tooltip content="Duplicate">
                              <Button size="slim" icon={DuplicateIcon} onClick={() => copyField(field.id)} />
                            </Tooltip>
                            <Tooltip content="Delete">
                              <Button size="slim" icon={DeleteIcon} tone="critical" onClick={() => deleteField(field.id)} />
                            </Tooltip>
                          </InlineStack>
                        </InlineStack>
                      </Box>

                      {field.type === "DROPDOWN" && expandedOptions[field.id] && (
                        <InlineOptionsPanel
                          field={field}
                          options={fieldOptions[field.id] || []}
                          onAdd={handleAddOption}
                          onDelete={handleDeleteOption}
                          onReorder={handleReorderOptions}
                          fetcher={fetcher}
                        />
                      )}

                      {index < fieldList.length - 1 && <Divider />}
                    </div>
                  ))}
                </BlockStack>
              )}
            </Card>

            {/* Live Preview */}
            <Card>
              <BlockStack gap="400">
                <BlockStack gap="050">
                  <Text variant="headingSm" fontWeight="semibold">Storefront preview</Text>
                  <Text variant="bodySm" tone="subdued">How customers will see your fields</Text>
                </BlockStack>
                <Divider />
                {fieldList.length === 0 ? (
                  <Box paddingBlock="400">
                    <Text variant="bodySm" tone="subdued" alignment="center">Add fields to see a preview</Text>
                  </Box>
                ) : (
                  <div style={{ background: "#f9fafb", borderRadius: "8px", padding: "16px", border: "1px solid #e1e3e5" }}>
                    <div style={{ fontSize: "12px", color: "#8c9196", marginBottom: "12px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                      Product page
                    </div>
                    {fieldList.map((field) => (
                      <FieldPreview
                        key={field.id}
                        field={field}
                        options={fieldOptions[field.id] || []}
                      />
                    ))}
                    <div style={{ marginTop: "16px", background: "#008060", color: "white", padding: "10px", borderRadius: "6px", textAlign: "center", fontSize: "14px", fontWeight: 600 }}>
                      Add to cart
                    </div>
                  </div>
                )}
              </BlockStack>
            </Card>

          </InlineGrid>
        </Layout.Section>
      </Layout>

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title="Add field"
        primaryAction={{ content: "Save field", onAction: submitField, loading: isSubmitting, disabled: !label.trim() }}
        secondaryActions={[{ content: "Cancel", onAction: () => setShowModal(false) }]}
      >
        <Modal.Section>
          <BlockStack gap="400">
            <TextField
              label="Field label"
              value={label}
              onChange={setLabel}
              placeholder="e.g. Engraving text, Gift message"
              autoComplete="off"
              helpText="This is what customers will see on the product page."
              autoFocus
              onKeyDown={(e) => { if (e.key === "Enter" && label.trim()) submitField(); }}
            />
            <Select
              label="Field type"
              options={FIELD_TYPES}
              value={type}
              onChange={setType}
              helpText="Choose the type of input you want customers to fill in."
            />
            {type === "TEXT" && (
              <TextField
                label="Placeholder text (optional)"
                value={placeholder}
                onChange={setPlaceholder}
                placeholder="e.g. Enter your text here..."
                autoComplete="off"
                helpText="Hint text shown inside the input field."
              />
            )}
            {type === "DROPDOWN" && (
              <Banner tone="info">After saving, click "Options" on the field to add dropdown choices.</Banner>
            )}
          </BlockStack>
        </Modal.Section>
      </Modal>

      <Modal
        open={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Delete field group"
        primaryAction={{ content: "Delete group", destructive: true, onAction: deleteGroup, loading: isSubmitting }}
        secondaryActions={[{ content: "Cancel", onAction: () => setShowDeleteModal(false) }]}
      >
        <Modal.Section>
          <BlockStack gap="300">
            <Text>Are you sure you want to delete <Text as="span" fontWeight="bold">"{group.name}"</Text>?</Text>
            <Text tone="subdued">This will permanently delete the group and all {group.fields.length} field{group.fields.length !== 1 ? "s" : ""} inside it. This action cannot be undone.</Text>
          </BlockStack>
        </Modal.Section>
      </Modal>

      {/* Delete Field Modal */}
      <Modal
        open={!!deleteFieldTarget}
        onClose={() => setDeleteFieldTarget(null)}
        title="Delete field"
        primaryAction={{ content: "Delete", destructive: true, onAction: confirmDeleteField }}
        secondaryActions={[{ content: "Cancel", onAction: () => setDeleteFieldTarget(null) }]}
      >
        <Modal.Section>
          <Text>Are you sure you want to delete this field? This cannot be undone.</Text>
        </Modal.Section>
      </Modal>
    </Page>
  );
}
