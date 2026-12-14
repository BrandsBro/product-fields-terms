import morgan from "morgan";

// Shopify includes short-lived credentials in embedded-app and OAuth URLs.
// Keep paths and status codes useful without recording those query strings.
morgan.token("url", (request) =>
  (request.originalUrl || request.url || "/").split("?", 1)[0],
);
