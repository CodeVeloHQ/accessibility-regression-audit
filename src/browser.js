import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { launch } from "chrome-launcher";
import puppeteer from "puppeteer-core";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");

function wait(milliseconds) {
  return milliseconds ? new Promise((resolve) => setTimeout(resolve, milliseconds)) : null;
}

function fingerprint(pageUrl, rule, target) {
  return `${pageUrl}|${rule}|${target}`;
}

async function accessibleNameSnapshots(page, selectors) {
  return page.evaluate((requestedSelectors) => requestedSelectors.flatMap((selector) =>
    [...document.querySelectorAll(selector)].map((element, index) => ({
      selector, index,
      name: element.getAttribute("aria-label")?.trim() ||
        element.getAttribute("alt")?.trim() ||
        element.getAttribute("title")?.trim() ||
        element.textContent?.replace(/\s+/g, " ").trim() || ""
    }))), selectors);
}

export async function auditPages(config, options = {}) {
  const userDataDir = await mkdtemp(path.join(tmpdir(), "accessibility-regression-audit-"));
  const chrome = await launch({ chromePath: options.chromePath, chromeFlags: config.settings.chromeFlags, userDataDir });
  let browser;
  try {
    browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${chrome.port}` });
    const axeSource = await readFile(axePath, "utf8");
    const results = [];
    for (const target of config.pages) {
      const page = await browser.newPage();
      try {
        await page.goto(target.url, { waitUntil: "networkidle2", timeout: config.settings.timeoutMs });
        await wait(config.settings.settleTimeMs);
        await page.evaluate(axeSource);
        const axe = await page.evaluate(async (tags) => globalThis.axe.run(document, { runOnly: { type: "tag", values: tags }, resultTypes: ["violations", "incomplete"] }), config.standards);
        const violations = axe.violations.flatMap((violation) => violation.nodes.map((node) => ({
          id: violation.id, impact: violation.impact ?? "unknown", help: violation.help,
          helpUrl: violation.helpUrl, target: node.target.join(" "), html: node.html,
          failureSummary: node.failureSummary,
          fingerprint: fingerprint(target.url, violation.id, node.target.join(" "))
        })));
        results.push({
          name: target.name, requestedUrl: target.url, finalUrl: page.url(), violations,
          incomplete: axe.incomplete.map((item) => ({ id: item.id, impact: item.impact, help: item.help, nodeCount: item.nodes.length })),
          nameSnapshots: await accessibleNameSnapshots(page, config.nameSnapshots)
        });
      } finally { await page.close(); }
    }
    return results;
  } finally {
    if (browser) await browser.disconnect();
    try { await chrome.kill(); } catch (error) {
      process.stderr.write(`Warning: unable to stop Chrome cleanly: ${error.message}\n`);
    }
    try {
      await rm(userDataDir, { force: true, maxRetries: 10, recursive: true, retryDelay: 200 });
    } catch (error) {
      process.stderr.write(`Warning: unable to remove temporary Chrome profile ${userDataDir}: ${error.message}\n`);
    }
  }
}
