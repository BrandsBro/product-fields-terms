import { authenticate } from "../shopify.server";

export const loader = () =>
  new Response(null, { status: 405, headers: { Allow: "POST" } });

export const action = async ({ request }) => {
  await authenticate.webhook(request);

  // Shopify already stores Formly responses as order line-item properties.
  // Acknowledge this notification without copying order data or changing orders.
  // This is idempotent, so retrying a delivery is safe.
  return new Response(null, { status: 200 });
};
