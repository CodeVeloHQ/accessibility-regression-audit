function exceptionFor(violation, exceptions, now) {
  return exceptions.find((exception) => {
    if (exception.rule !== violation.id) return false;
    if (exception.target && !violation.target.includes(exception.target)) return false;
    return !exception.expires || new Date(exception.expires).getTime() >= now.getTime();
  });
}

function snapshotKey(snapshot) {
  return `${snapshot.selector}[${snapshot.index}]`;
}

export function evaluatePage(raw, config, baseline, now = new Date()) {
  const violations = raw.violations.map((violation) => {
    const exception = exceptionFor(violation, config.exceptions, now);
    return { ...violation, excepted: Boolean(exception), exception: exception ?? null };
  });
  const active = violations.filter((violation) => !violation.excepted);
  const critical = active.filter((violation) => violation.impact === "critical");
  const previousFingerprints = new Set(baseline?.violations?.filter((item) => !item.excepted).map((item) => item.fingerprint) ?? []);
  const currentFingerprints = new Set(active.map((item) => item.fingerprint));
  const newViolations = active.filter((item) => !previousFingerprints.has(item.fingerprint));
  const resolvedViolations = (baseline?.violations ?? []).filter((item) => !item.excepted && !currentFingerprints.has(item.fingerprint));

  const baselineNames = new Map((baseline?.nameSnapshots ?? []).map((snapshot) => [snapshotKey(snapshot), snapshot.name]));
  const currentNames = new Map(raw.nameSnapshots.map((snapshot) => [snapshotKey(snapshot), snapshot.name]));
  const changedNames = baseline ? raw.nameSnapshots.flatMap((snapshot) => {
    const key = snapshotKey(snapshot);
    const previous = baselineNames.get(key);
    return previous !== undefined && previous !== snapshot.name
      ? [{ key, previous, current: snapshot.name }]
      : [];
  }) : [];
  const removedNames = baseline ? [...baselineNames.entries()].flatMap(([key, previous]) =>
    currentNames.has(key) ? [] : [{ key, previous, current: null }]) : [];
  const nameRegressions = [...changedNames, ...removedNames];
  const failures = [];
  if (active.length > config.budgets.maximumViolations) failures.push(`${active.length} active violation(s) exceed budget ${config.budgets.maximumViolations}`);
  if (critical.length > config.budgets.maximumCritical) failures.push(`${critical.length} critical violation(s) exceed budget ${config.budgets.maximumCritical}`);
  if (baseline && newViolations.length) failures.push(`${newViolations.length} new violation(s) were introduced`);
  if (nameRegressions.length) failures.push(`${nameRegressions.length} accessible name snapshot(s) changed`);
  return { ...raw, violations, activeViolationCount: active.length, criticalViolationCount: critical.length, newViolations, resolvedViolations, nameRegressions, failures, passed: failures.length === 0 };
}

export function evaluateAudit(rawPages, config, baselines = new Map(), now = new Date()) {
  return rawPages.map((page) => evaluatePage(page, config, baselines.get(page.requestedUrl), now));
}
