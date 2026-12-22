import test from "node:test";
import assert from "node:assert/strict";
import { reportCsv } from "../src/components/admin/adminReport.js";

test("report preserves the original count timestamp, zero and per-currency decimal strings", () => {
  const stamp = "2026-12-22T10:02:03.000Z";
  const metrics = [{ key: "users", label: "App users", count: 8 }, { key: "orders", label: "Orders", count: 0 }];
  const csv = reportCsv(metrics, {
    size: 1000,
    rows: [
      { currency: "ILS", amount: "1234567890987.01", eligible: 4 },
      { currency: "USD", amount: "0.10", eligible: 1 },
    ],
  }, stamp);
  const lines = csv.trimEnd().split("\r\n");
  assert.equal(lines.length, 5);
  assert.equal(lines[1], "App users,8,,,Platform,");
  assert.equal(lines[2], `Orders,0,,,Platform,${stamp}`);
  assert.match(lines[3], /^Eligible order value,4,ILS,1234567890987\.01,Up to 1000 highest order IDs/);
  assert.match(lines[4], /^Eligible order value,1,USD,0\.10,/);
});

test("partial reports omit an unavailable count and never invent monetary data", () => {
  const metrics = [{ key: "stores", label: "Stores", count: 18 }];
  const csv = reportCsv(metrics, null, null);
  assert.doesNotMatch(csv, /Orders,|Eligible order value|undefined|null/);
  assert.equal(csv, reportCsv(metrics, { size: 1000, rows: [] }, null));
});
