import { readFile } from "node:fs/promises";
import path from "node:path";
import YAML from "yaml";

function object(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} must be an object`);
}

function integer(value, label, minimum) {
  if (!Number.isInteger(value) || value < minimum) throw new Error(`${label} must be an integer of at least ${minimum}`);
}

export function validateConfig(raw) {
  object(raw, "Configuration");
  if (raw.version !== 1) throw new Error("Configuration version must be 1");
  if (!Array.isArray(raw.pages) || raw.pages.length === 0) throw new Error("At least one page is required");
  const pages = raw.pages.map((page, index) => {
    object(page, `Page ${index + 1}`);
    if (typeof page.name !== "string" || !page.name.trim()) throw new Error(`Page ${index + 1} requires a name`);
    let url;
    try { url = new URL(page.url); } catch { throw new Error(`Page ${page.name} has an invalid URL`); }
    if (!["http:", "https:"].includes(url.protocol)) throw new Error(`Page ${page.name} must use HTTP or HTTPS`);
    return { name: page.name.trim(), url: url.toString() };
  });
  const standards = raw.standards ?? ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
  if (!Array.isArray(standards) || standards.some((tag) => typeof tag !== "string")) throw new Error("standards must be an array of strings");
  const budgets = raw.budgets ?? {};
  object(budgets, "budgets");
  const maximumViolations = budgets.maximum_violations ?? 0;
  const maximumCritical = budgets.maximum_critical ?? 0;
  integer(maximumViolations, "budgets.maximum_violations", 0);
  integer(maximumCritical, "budgets.maximum_critical", 0);
  const exceptions = raw.exceptions ?? [];
  if (!Array.isArray(exceptions)) throw new Error("exceptions must be an array");
  const normalizedExceptions = exceptions.map((exception, index) => {
    object(exception, `Exception ${index + 1}`);
    if (typeof exception.rule !== "string") throw new Error(`Exception ${index + 1} requires a rule`);
    if (exception.target !== undefined && typeof exception.target !== "string") throw new Error(`Exception ${index + 1} target must be a string`);
    if (exception.expires !== undefined && Number.isNaN(Date.parse(exception.expires))) throw new Error(`Exception ${index + 1} has an invalid expiration date`);
    return { rule: exception.rule, target: exception.target ?? null, expires: exception.expires ?? null, reason: exception.reason ?? "Approved exception" };
  });
  const nameSnapshots = raw.name_snapshots ?? [];
  if (!Array.isArray(nameSnapshots) || nameSnapshots.some((entry) => typeof entry !== "string" || !entry)) throw new Error("name_snapshots must be an array of selectors");
  const settings = raw.settings ?? {};
  object(settings, "settings");
  const timeoutMs = settings.timeout_ms ?? 15000;
  const settleTimeMs = settings.settle_time_ms ?? 500;
  integer(timeoutMs, "settings.timeout_ms", 1);
  integer(settleTimeMs, "settings.settle_time_ms", 0);
  const chromeFlags = settings.chrome_flags ?? ["--headless", "--no-sandbox", "--disable-dev-shm-usage"];
  if (!Array.isArray(chromeFlags) || chromeFlags.some((flag) => typeof flag !== "string")) throw new Error("settings.chrome_flags must be an array of strings");
  return {
    version: 1, pages, standards,
    budgets: { maximumViolations, maximumCritical }, exceptions: normalizedExceptions, nameSnapshots,
    settings: { timeoutMs, settleTimeMs, chromeFlags, outputDirectory: settings.output_directory ?? "reports" }
  };
}

export async function loadConfig(filePath) {
  return validateConfig(YAML.parse(await readFile(path.resolve(filePath), "utf8")));
}
