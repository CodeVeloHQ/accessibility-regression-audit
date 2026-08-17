import assert from "node:assert/strict";
import test from "node:test";
import { createMarkdownReport } from "../src/report.js";

test("creates a readable report", () => {
  const markdown = createMarkdownReport({ passed: false, generatedAt: "2026-08-16T00:00:00Z", pages: [{
    name: "Home", finalUrl: "https://example.com/", activeViolationCount: 1, criticalViolationCount: 0,
    newViolations: [], resolvedViolations: [], nameRegressions: [], incomplete: [],
    violations: [{ id: "color-contrast", helpUrl: "https://example.com/help", impact: "serious", target: ".hero", excepted: false }],
    failures: ["1 active violation(s) exceed budget 0"]
  }] });
  assert.match(markdown, /❌ Failed/);
  assert.match(markdown, /color-contrast/);
});
