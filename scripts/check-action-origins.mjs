import assert from "node:assert/strict";

// For local runs, start the server with RENDER=true to simulate its proxy.
const base = new URL(process.argv[2] || "http://127.0.0.1:3001");
const publicUrl = new URL(base);
publicUrl.protocol = "https:";
const cases = [
  ["HTTPS proxy origin reaches Shopify authentication", publicUrl.origin, 410],
  ["foreign origin rejected", "https://example.invalid", 400],
  ["HTTP downgrade rejected", `http://${publicUrl.host}`, 400],
];
let failed = false;
for (const [label, origin, expected] of cases) {
  const response = await fetch(new URL("/app/settings.data", base), {
    method: "POST",
    redirect: "manual",
    headers: {
      Origin: origin,
      "X-Forwarded-Proto": "https",
      "X-Forwarded-Host": publicUrl.host,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "atcText=Add+to+cart",
  });
  // No merchant context is supplied, so Shopify must refuse the legitimate
  // origin with its 410 authentication response after it passes CSRF checks.
  const ok = response.status === expected;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}: HTTP ${response.status} (expected ${expected})`);
  if (!ok) failed = true;
}
assert(!failed, "Action origin regression check failed");
