#!/usr/bin/env node
// =====================================================================
// Vendra — Customer & Merchant evidence (Aya)
//
// Runs against the REAL backend (npm run dev) connected to shopdb_full and
// produces the evidence for the report:
//   1. Customer journey: browse stores -> store products -> product page ->
//      cart -> checkout -> order history -> order details
//   2. Merchant: dashboard, product search, orders (own store only)
//   3. Tenant isolation: merchant B / a customer / no login trying to read or
//      change merchant A's data must be rejected (401 / 403 / 404)
//   4. Speed: every request is timed (median and p95 of several runs) and
//      checked against the targets (store pages & purchase < 1 s,
//      search & merchant dashboard < 2 s)
//
// Usage (from the backend folder, with the backend running):
//   node scripts/aya-evidence.mjs
// Optional environment variables:
//   API=http://localhost:4000/api
//   MERCHANT_A_EMAIL / MERCHANT_A_PASSWORD   (a store owner)
//   MERCHANT_B_EMAIL / MERCHANT_B_PASSWORD   (a store owner of ANOTHER tenant)
//   CUSTOMER_EMAIL / CUSTOMER_PASSWORD       (omit to register a new test customer)
//   SKIP_CHECKOUT=1                          (do not place a real order)
//   RUNS=5                                   (timed repetitions per read request)
// Output: ../docs/database-evidence/customer-merchant/ (results.csv, results.json, report.md)
// =====================================================================

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";

const API = (process.env.API || "http://localhost:4000/api").replace(/\/$/, "");
const RUNS = Math.max(1, Number(process.env.RUNS || 5));
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "docs", "database-evidence", "customer-merchant");

const results = [];      // timing rows
const isolation = [];    // isolation rows
const journey = [];      // journey steps

// ---------- http ----------
async function call(method, path, { token, body, headers = {} } = {}) {
  const started = performance.now();
  const res = await fetch(API + path, {
    method,
    headers: {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers
    },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  const ms = performance.now() - started;
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  return { status: res.status, data, ms };
}

const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const p95 = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)]; };

// Time a READ request RUNS times (first run = cold) and record it against a target.
async function timed(area, label, path, targetMs, opts = {}) {
  const times = []; let last;
  for (let i = 0; i < RUNS; i++) { last = await call("GET", path, opts); times.push(last.ms); }
  const row = {
    area, label, endpoint: `GET ${path}`, status: last.status,
    cold_ms: +times[0].toFixed(1), median_ms: +median(times).toFixed(1), p95_ms: +p95(times).toFixed(1),
    target_ms: targetMs, result: last.status < 400 && median(times) < targetMs ? "PASS" : "FAIL"
  };
  results.push(row);
  log(`${row.result === "PASS" ? "✔" : "✘"} [${area}] ${label}: median ${row.median_ms} ms (cold ${row.cold_ms}, p95 ${row.p95_ms}) target < ${targetMs} ms · HTTP ${row.status}`);
  return last;
}

// Record ONE write/step with its own timing.
function step(area, label, endpoint, res, targetMs) {
  const ok = res.status < 400 && (!targetMs || res.ms < targetMs);
  const row = { area, label, endpoint, status: res.status, cold_ms: +res.ms.toFixed(1), median_ms: +res.ms.toFixed(1), p95_ms: +res.ms.toFixed(1), target_ms: targetMs || "", result: ok ? "PASS" : "FAIL" };
  results.push(row);
  log(`${ok ? "✔" : "✘"} [${area}] ${label}: ${row.median_ms} ms · HTTP ${res.status}${res.status >= 400 ? ` · ${res.data?.error || ""}` : ""}`);
  return res;
}

async function expectDenied(test, expected, method, path, opts) {
  const res = await call(method, path, opts);
  const pass = expected.includes(res.status);
  isolation.push({ test, request: `${method} ${path}`, expected: expected.join(" or "), actual: res.status, message: res.data?.error || "", result: pass ? "PASS" : "FAIL" });
  log(`${pass ? "✔" : "✘"} [isolation] ${test}: HTTP ${res.status} (expected ${expected.join("/")})`);
  return res;
}

function log(line) { console.log(line); }

async function login(email, password) {
  const res = await call("POST", "/auth/login", { body: { email, password } });
  if (res.status !== 200) throw new Error(`Login failed for ${email}: ${res.status} ${res.data?.error || ""}`);
  return res.data.token;
}

// ---------- main ----------
async function main() {
  console.log(`\nVendra customer & merchant evidence · API ${API} · ${RUNS} runs per read\n`);
  const health = await call("GET", "/db-health");
  if (health.status !== 200) throw new Error(`Backend/database not reachable (${health.status}). Start the SSH tunnel and npm run dev first.`);

  // ---------------- 1. Customer journey ----------------
  console.log("— Customer journey —");
  let customerToken;
  if (process.env.CUSTOMER_EMAIL) {
    customerToken = await login(process.env.CUSTOMER_EMAIL, process.env.CUSTOMER_PASSWORD);
  } else {
    const email = `aya.journey.${Date.now()}@vendra.test`;
    const reg = step("customer", "Register test customer", "POST /auth/register", await call("POST", "/auth/register", { body: { email, password: "Journey-Test-2026" } }), 1000);
    if (reg.status >= 400) throw new Error("Could not register a test customer. Set CUSTOMER_EMAIL / CUSTOMER_PASSWORD or enable ENABLE_AUTH_WRITES.");
    customerToken = reg.data.token;
    journey.push(`Registered customer ${email}`);
  }

  const stores = await timed("customer", "Browse stores", "/stores?limit=20", 1000);
  const store = stores.data?.data?.[0];
  journey.push(`Opened the stores page (${stores.data?.data?.length ?? 0} stores)`);

  const storeProducts = await timed("customer", "Store products page", `/stores/${encodeURIComponent(store.slug)}/products?limit=20`, 1000);
  let product = (storeProducts.data?.data || []).find((p) => (p.stock_qty ?? 1) > 0 && p.is_active !== false);
  if (!product) {
    const any = await call("GET", "/catalog/products?limit=50&sort=newest");
    product = any.data?.data?.find((p) => p.stock_qty > 0);
  }
  journey.push(`Opened store "${store.name}" and picked "${product.title}"`);

  await timed("customer", "Product page", `/catalog/products/${product.id}`, 1000);
  await timed("customer", "Product reviews", `/products/${product.id}/reviews?limit=10`, 1000);
  await timed("search", "Catalog browse (all, newest)", "/catalog/products?limit=24&sort=newest", 2000);
  for (const term of ["phone", "shirt", "book", "garden"]) await timed("search", `Search "${term}"`, `/catalog/products?q=${term}&limit=24`, 2000);
  await timed("search", "Filter: category + max price + sort", `/catalog/products?category=${encodeURIComponent(product.category)}&max_price=200&sort=price_asc&limit=24`, 2000);

  await call("DELETE", "/cart", { token: customerToken });
  step("customer", "Add to cart", "POST /cart/items", await call("POST", "/cart/items", { token: customerToken, body: { product_id: String(product.id), quantity: 1 } }), 1000);
  await timed("customer", "View cart", "/cart", 1000, { token: customerToken });
  journey.push("Added the product to the cart");

  let orderId = null;
  if (process.env.SKIP_CHECKOUT === "1") {
    journey.push("Checkout skipped (SKIP_CHECKOUT=1)");
  } else {
    const co = step("customer", "Checkout (place order)", "POST /customer/checkout",
      await call("POST", "/customer/checkout", { token: customerToken, body: { firstName: "Journey", lastName: "Test", countryCode: "PS", city: "Nablus" } }), 1000);
    if (co.status < 400) { orderId = co.data.order.id; journey.push(`Placed order ${co.data.order.order_number} (total ${co.data.order.total})`); }
    else journey.push(`Checkout failed: ${co.data?.error}`);
  }
  const history = await timed("customer", "Order history", "/customer/orders?limit=20", 1000, { token: customerToken });
  const listed = orderId ? (history.data?.data || []).some((o) => String(o.id) === String(orderId)) : null;
  if (orderId) {
    await timed("customer", "Order details", `/customer/orders/${orderId}`, 1000, { token: customerToken });
    journey.push(listed ? "The new order appears in the order history ✔" : "The new order is MISSING from the order history ✘");
  }

  // ---------------- 2. Merchant ----------------
  console.log("\n— Merchant —");
  const aEmail = process.env.MERCHANT_A_EMAIL, bEmail = process.env.MERCHANT_B_EMAIL;
  if (!aEmail) {
    console.log("(set MERCHANT_A_EMAIL / MERCHANT_A_PASSWORD to time the merchant dashboard and test isolation)");
  } else {
    const tA = await login(aEmail, process.env.MERCHANT_A_PASSWORD);
    const storesA = await call("GET", "/merchant/stores", { token: tA });
    const storeA = storesA.data?.data?.[0];
    const hA = storesA.data?.data?.length > 1 ? { "x-store-id": String(storeA.id) } : {};
    await timed("merchant", "Dashboard (fresh, no cache)", "/merchant/dashboard?fresh=1", 2000, { token: tA, headers: hA });
    await timed("merchant", "Dashboard (cached)", "/merchant/dashboard", 2000, { token: tA, headers: hA });
    const prodsA = await timed("merchant", "My products (page 1)", "/merchant/products?limit=20", 2000, { token: tA, headers: hA });
    await timed("merchant", "Search my products", `/merchant/products?q=${encodeURIComponent(String(prodsA.data?.data?.[0]?.title || "a").split(" ")[0])}&limit=20`, 2000, { token: tA, headers: hA });
    await timed("merchant", "Low-stock filter", "/merchant/products?stock=low&sort=stock_asc&limit=20", 2000, { token: tA, headers: hA });
    const ordersA = await timed("merchant", "My orders (page 1)", "/merchant/orders?limit=20", 2000, { token: tA, headers: hA });
    await timed("merchant", "My orders filtered by status", "/merchant/orders?status=delivered&limit=20", 2000, { token: tA, headers: hA });
    const productA = prodsA.data?.data?.[0];
    const orderA = ordersA.data?.data?.[0];
    if (orderA) await timed("merchant", "Order details", `/merchant/orders/${orderA.id}`, 2000, { token: tA, headers: hA });

    // ---------------- 3. Tenant isolation ----------------
    console.log("\n— Tenant isolation —");
    await expectDenied("No login → merchant dashboard", [401], "GET", "/merchant/dashboard");
    await expectDenied("Customer → merchant dashboard", [403], "GET", "/merchant/dashboard", { token: customerToken });
    await expectDenied("Customer → merchant A product list", [403], "GET", "/merchant/products", { token: customerToken });
    if (bEmail) {
      const tB = await login(bEmail, process.env.MERCHANT_B_PASSWORD);
      const storesB = await call("GET", "/merchant/stores", { token: tB });
      const hB = storesB.data?.data?.length > 1 ? { "x-store-id": String(storesB.data.data[0].id) } : {};
      const sameTenant = storesB.data?.data?.some((s) => s.tenant_id === storeA.tenant_id);
      if (sameTenant) console.log("  note: merchant B shares a tenant with A — use a merchant of a different tenant for the strongest proof");
      await expectDenied("Merchant B selects merchant A's store (x-store-id)", [403], "GET", "/merchant/me", { token: tB, headers: { "x-store-id": String(storeA.id) } });
      if (productA) {
        await expectDenied("Merchant B reads merchant A's product", [404], "GET", `/merchant/products/${productA.id}`, { token: tB, headers: hB });
        await expectDenied("Merchant B edits merchant A's product price", [404, 503], "PATCH", `/merchant/products/${productA.id}`, { token: tB, headers: hB, body: { price: "0.01" } });
        await expectDenied("Merchant B changes merchant A's stock", [404, 503], "POST", `/merchant/products/${productA.id}/stock`, { token: tB, headers: hB, body: { delta: -1 } });
        const check = await call("GET", `/merchant/products/${productA.id}`, { token: tA, headers: hA });
        isolation.push({ test: "Merchant A's product unchanged afterwards", request: `GET /merchant/products/${productA.id}`, expected: `price ${productA.price}, stock ${productA.stock_qty}`, actual: `price ${check.data?.data?.price}, stock ${check.data?.data?.stock_qty}`, message: "", result: check.data?.data?.price === productA.price && check.data?.data?.stock_qty === productA.stock_qty ? "PASS" : "FAIL" });
      }
      if (orderA) {
        await expectDenied("Merchant B reads merchant A's order", [404], "GET", `/merchant/orders/${orderA.id}`, { token: tB, headers: hB });
        await expectDenied("Merchant B changes merchant A's order status", [404, 503], "PATCH", `/merchant/orders/${orderA.id}/status`, { token: tB, headers: hB, body: { status: "cancelled" } });
      }
      const ordersB = await call("GET", "/merchant/orders?limit=50", { token: tB, headers: hB });
      const leaked = (ordersB.data?.data || []).filter((o) => (ordersA.data?.data || []).some((a) => a.id === o.id));
      isolation.push({ test: "Merchant B's order list contains none of A's orders", request: "GET /merchant/orders", expected: "0 shared orders", actual: `${leaked.length} shared`, message: "", result: leaked.length === 0 ? "PASS" : "FAIL" });
    } else {
      console.log("(set MERCHANT_B_EMAIL / MERCHANT_B_PASSWORD — a store owner of another tenant — for the cross-tenant tests)");
    }
  }
  if (orderId) {
    // a different customer must not see this customer's order
    const other = await call("POST", "/auth/register", { body: { email: `aya.other.${Date.now()}@vendra.test`, password: "Journey-Test-2026" } });
    if (other.status < 400) await expectDenied("Another customer reads this customer's order", [404, 403], "GET", `/customer/orders/${orderId}`, { token: other.data.token });
  }

  // ---------------- output ----------------
  mkdirSync(OUT, { recursive: true });
  const csv = (rows) => [Object.keys(rows[0]).join(","), ...rows.map((r) => Object.values(r).map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))].join("\n");
  writeFileSync(join(OUT, "performance.csv"), csv(results));
  if (isolation.length) writeFileSync(join(OUT, "tenant-isolation.csv"), csv(isolation));
  writeFileSync(join(OUT, "results.json"), JSON.stringify({ api: API, runs: RUNS, generated_at: new Date().toISOString(), journey, performance: results, isolation }, null, 2));

  const pass = (rows) => rows.filter((r) => r.result === "PASS").length;
  const md = [
    `# Customer & Merchant evidence`,
    ``,
    `Generated ${new Date().toISOString()} against \`${API}\` (${RUNS} runs per read request; median shown, first run = cold).`,
    ``,
    `## Customer journey`,
    ...journey.map((j, i) => `${i + 1}. ${j}`),
    ``,
    `## Performance (${pass(results)}/${results.length} within target)`,
    ``,
    `| Area | Request | Median ms | Cold ms | p95 ms | Target | Result |`,
    `|---|---|---:|---:|---:|---:|---|`,
    ...results.map((r) => `| ${r.area} | ${r.label} | ${r.median_ms} | ${r.cold_ms} | ${r.p95_ms} | < ${r.target_ms || "—"} | ${r.result} |`),
    ``,
    ...(isolation.length ? [
      `## Tenant isolation (${pass(isolation)}/${isolation.length} passed)`,
      ``,
      `| Test | Request | Expected | Actual | Result |`,
      `|---|---|---|---|---|`,
      ...isolation.map((r) => `| ${r.test} | \`${r.request}\` | ${r.expected} | ${r.actual} | ${r.result} |`)
    ] : [])
  ].join("\n");
  writeFileSync(join(OUT, "report.md"), md);

  console.log(`\nPerformance: ${pass(results)}/${results.length} within target · Isolation: ${pass(isolation)}/${isolation.length} passed`);
  console.log(`Evidence written to ${OUT}`);
  if (results.some((r) => r.result === "FAIL") || isolation.some((r) => r.result === "FAIL")) process.exitCode = 1;
}

main().catch((err) => { console.error(`\n✘ ${err.message}`); process.exit(1); });
