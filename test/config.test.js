import assert from "node:assert/strict";
import test from "node:test";
import { validateConfig } from "../src/config.js";

const valid = { version: 1, pages: [{ name: "Home", url: "https://example.com" }] };

test("normalizes defaults", () => {
  const config = validateConfig(valid);
  assert.equal(config.pages[0].url, "https://example.com/");
  assert.equal(config.budgets.maximumViolations, 0);
  assert.ok(config.standards.includes("wcag22aa"));
});

test("normalizes exceptions and snapshots", () => {
  const config = validateConfig({ ...valid, exceptions: [{ rule: "color-contrast", target: ".legacy", expires: "2026-12-31" }], name_snapshots: ["button"] });
  assert.equal(config.exceptions[0].target, ".legacy");
  assert.deepEqual(config.nameSnapshots, ["button"]);
});

test("rejects invalid configuration", () => {
  assert.throws(() => validateConfig({ ...valid, pages: [] }), /At least one page/);
  assert.throws(() => validateConfig({ ...valid, exceptions: [{ rule: "x", expires: "never" }] }), /expiration/);
  assert.throws(() => validateConfig({ ...valid, budgets: { maximum_violations: -1 } }), /maximum_violations/);
});
