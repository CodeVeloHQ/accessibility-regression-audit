const mark = (passed) => passed ? "✅" : "❌";

export function createMarkdownReport(report) {
  const lines = ["# Accessibility regression audit", "", `**Status:** ${mark(report.passed)} ${report.passed ? "Passed" : "Failed"}`, "", `Generated: ${report.generatedAt}`, ""];
  for (const page of report.pages) {
    lines.push(`## ${page.name}`, "", `[${page.finalUrl}](${page.finalUrl})`, "",
      `Active violations: **${page.activeViolationCount}** · Critical: **${page.criticalViolationCount}** · New: **${page.newViolations.length}** · Resolved: **${page.resolvedViolations.length}**`, "");
    if (page.violations.length) {
      lines.push("| Rule | Impact | Target | Status |", "| --- | --- | --- | --- |");
      for (const violation of page.violations) {
        const status = violation.excepted ? `Excepted${violation.exception.expires ? ` until ${violation.exception.expires}` : ""}` : "Active";
        lines.push(`| [${violation.id}](${violation.helpUrl}) | ${violation.impact} | \`${violation.target.replaceAll("|", "\\|")}\` | ${status} |`);
      }
      lines.push("");
    }
    if (page.nameRegressions.length) {
      lines.push("### Accessible name regressions", "");
      for (const item of page.nameRegressions) lines.push(`- \`${item.key}\`: ${JSON.stringify(item.previous)} → ${JSON.stringify(item.current)}`);
      lines.push("");
    }
    if (page.failures.length) {
      lines.push("### Failures", "", ...page.failures.map((failure) => `- ${failure}`), "");
    }
    if (page.incomplete.length) {
      lines.push("### Manual review", "", ...page.incomplete.map((item) => `- ${item.id}: ${item.help} (${item.nodeCount} node(s))`), "");
    }
  }
  return `${lines.join("\n")}\n`;
}
