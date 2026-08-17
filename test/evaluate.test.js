import assert from "node:assert/strict";
import test from "node:test";
import { evaluatePage } from "../src/evaluate.js";

const raw = {
  name: "Home", requestedUrl: "https://example.com/", finalUrl: "https://example.com/",
  violations: [
    { id: "button-name", impact: "critical", target: "#submit", fingerprint: "home|button-name|#submit" },
    { id: "color-contrast", impact: "serious", target: ".legacy", fingerprint: "home|color-contrast|.legacy" }
  ],
  incomplete: [], nameSnapshots: [{ selector: "button", index: 0, name: "Submit" }]
};

test("applies active exceptions and budgets", () => {
  const result = evaluatePage(raw, {
    exceptions: [{ rule: "color-contrast", target: ".legacy", expires: "2026-12-31", reason: "Legacy" }],
    budgets: { maximumViolations: 1, maximumCritical: 1 }
  }, null, new Date("2026-08-16"));
  assert.equal(result.passed, true);
  assert.equal(result.activeViolationCount, 1);
  assert.equal(result.violations[1].excepted, true);
});

test("detects new violations and accessible name changes", () => {
  const baseline = {
    violations: [],
    nameSnapshots: [{ selector: "button", index: 0, name: "Send" }]
  };
  const result = evaluatePage(raw, {
    exceptions: [], budgets: { maximumViolations: 5, maximumCritical: 5 }
  }, baseline, new Date("2026-08-16"));
  assert.equal(result.newViolations.length, 2);
  assert.equal(result.nameRegressions.length, 1);
  assert.equal(result.passed, false);
});

test("expires exceptions", () => {
  const result = evaluatePage(raw, {
    exceptions: [{ rule: "color-contrast", target: ".legacy", expires: "2026-01-01" }],
    budgets: { maximumViolations: 1, maximumCritical: 1 }
  }, null, new Date("2026-08-16"));
  assert.equal(result.activeViolationCount, 2);
  assert.equal(result.passed, false);
});

test("detects removed accessible name snapshots", () => {
  const result = evaluatePage({ ...raw, nameSnapshots: [] }, {
    exceptions: [], budgets: { maximumViolations: 5, maximumCritical: 5 }
  }, { violations: raw.violations, nameSnapshots: raw.nameSnapshots }, new Date("2026-08-16"));
  assert.equal(result.nameRegressions[0].current, null);
  assert.equal(result.passed, false);
});
