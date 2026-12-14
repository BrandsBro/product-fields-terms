import process from "node:process";

process.env.NODE_ENV ??= "production";

const [
  { default: express },
  { default: compression },
  { default: morgan },
  { createRequestHandler },
  build,
] = await Promise.all([
  import("express"),
  import("compression"),
  import("morgan"),
  import("@react-router/express"),
  import("../build/server/index.js"),
]);
await import("./request-logging.mjs");

const app = express();
app.disable("x-powered-by");
// Render terminates HTTPS at its proxy. Let the adapter see the original
// scheme and host, so same-origin form submissions pass the CSRF check.
app.set("trust proxy", process.env.RENDER === "true" ? 1 : false);
app.use(compression());
app.use("/assets", express.static("build/client/assets", { immutable: true, maxAge: "1y" }));
app.use(express.static("build/client", { maxAge: "1h" }));
app.use(express.static("public", { maxAge: "1h" }));
app.use(morgan("tiny"));
app.all("*", createRequestHandler({ build, mode: process.env.NODE_ENV }));

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "0.0.0.0";
const server = app.listen(port, host, () => {
  console.log(`Formly listening on http://${host}:${port}`);
});
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, () => server.close(() => process.exit(0)));
}
