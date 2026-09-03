import db from "../db.server";

export const loader = async ({ request }) => {
  console.log("api.fields: request received");
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");
  const productId = url.searchParams.get("productId");
  const collectionIdsParam = url.searchParams.get("collectionIds") || "";

  console.log("api.fields: shop=", shop, "productId=", productId);

  if (!shop) return Response.json({ fields: [], settings: null }, { status: 400 });
  if (!shop.includes(".myshopify.com") && !shop.includes(".shopify.com")) {
    return Response.json({ fields: [], settings: null }, { status: 400 });
  }

  const productGid = `gid://shopify/Product/${productId}`;
  const collectionGids = collectionIdsParam
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
    .map((id) => `gid://shopify/Collection/${id}`);

  const defaultSettings = {
    enableFormlyCart: false,
    atcText: "Add to cart",
    atcColor: "#000000",
    atcTextColor: "#ffffff",
    buyNowEnabled: true,
    buyNowText: "Buy it now",
    buyNowColor: "#5a31f4",
    buyNowTextColor: "#ffffff",
  };

  try {
    console.log("api.fields: querying DB");
    const allGroups = await db.fieldGroup.findMany({
      where: { shop, isActive: true },
      include: {
        fields: {
          include: { options: { orderBy: { order: "asc" } } },
          orderBy: { order: "asc" },
        },
      },
    });
    console.log("api.fields: got groups", allGroups.length);

    let shopSettings = null;
    try {
      shopSettings = await db.shopSettings.findUnique({ where: { shop } });
      console.log("api.fields: got shopSettings", shopSettings);
    } catch (settingsErr) {
      console.error("api.fields: shopSettings error", settingsErr.message);
    }

    const groups = allGroups.filter((group) => {
      if (!group.productId) return true;
      if (group.productId === "none") return false;
      const targets = group.productId.split(",").map((id) => id.trim()).filter(Boolean);
      if (targets.length === 0) return true;
      return targets.some((target) => target === productGid || collectionGids.includes(target));
    });

    const fields = groups.flatMap((group) => group.fields);
    const settings = shopSettings || defaultSettings;

    console.log("api.fields: returning fields", fields.length);
    return Response.json({ fields, settings }, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET",
        "Cache-Control": "public, max-age=60",
      },
    });
  } catch (err) {
    console.error("api.fields: FATAL ERROR", err.message, err.stack);
    return Response.json({ fields: [], settings: defaultSettings }, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET",
      },
    });
  }
};
