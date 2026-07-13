import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }) => {
  const { topic, shop, payload } = await authenticate.webhook(request);
  console.log(`Compliance webhook received: ${topic} from ${shop}`);

  if (topic === "SHOP_REDACT") {
    await db.fieldGroup.deleteMany({ where: { shop } });
    await db.session.deleteMany({ where: { shop } });
  }

  // For CUSTOMERS_DATA_REQUEST and CUSTOMERS_REDACT:
  // We don't store personal customer data — customer field responses
  // are stored as Shopify line item properties, not in our database.

  return new Response(null, { status: 200 });
};
