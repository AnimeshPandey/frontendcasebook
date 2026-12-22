// Same order as Lighthouse's own report renderer, v12 and v13.

export function readReport(data) {
  const lhr = data && data.lighthouseResult ? data.lighthouseResult : data;
  if (!lhr || typeof lhr !== 'object' || !lhr.audits || !lhr.categories) {
    if (data && Array.isArray(data.steps)) throw new Error('This is a Lighthouse user-flow report. Save one step as JSON and drop that.');
    throw new Error('This is not a Lighthouse report: it has no audits or categories.');
  }
  return lhr;
}

const INVERSE_ERFC_ONE_FIFTH = 0.9061938024368232;

function erf(x) {
  const sign = Math.sign(x);
  x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  const y = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  return sign * (1 - y * Math.exp(-x * x));
}

export function logNormalScore({ median, p10 }, value) {
  if (!(median > 0) || !(p10 > 0) || p10 >= median) return null;
  if (value <= 0) return 1;
  const x = Math.log(Math.max(Number.MIN_VALUE, value / median)) * INVERSE_ERFC_ONE_FIFTH / -Math.log(Math.max(Number.MIN_VALUE, p10 / median));
  const p = (1 - erf(x)) / 2;
  let score;
  if (value <= p10) score = Math.max(0.9, Math.min(1, p));
  else if (value <= median) score = Math.max(0.5, Math.min(0.8999999999999999, p));
  else score = Math.max(0, Math.min(0.49999999999999994, p));
  if (score > 0.9) score += 0.05 * (score - 0.9);
  return Math.floor(score * 100) / 100;
}

function showAsPassed(a) {
  if (a.scoreDisplayMode === 'manual' || a.scoreDisplayMode === 'notApplicable') return true;
  if (a.scoreDisplayMode === 'error' || a.scoreDisplayMode === 'informative') return false;
  return Number(a.score) >= 0.9;
}

function impact(audit, metrics) {
  let overall = 0, linear = 0;
  for (const [acronym, savings] of Object.entries(audit.metricSavings || {})) {
    const m = metrics.find((x) => x.acronym === acronym);
    if (savings === undefined || !m || m.result.score === null || !m.result.numericValue) continue;
    const value = m.result.numericValue;
    linear += savings / value * m.weight;
    if (!m.result.scoringOptions) continue;
    const next = logNormalScore(m.result.scoringOptions, value - savings);
    if (next !== null) overall += (next - m.result.score) * m.weight;
  }
  return { overall, linear };
}

function plain(markdown) {
  return String(markdown || '').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1').replace(/`([^`]+)`/g, '$1').trim();
}

function learnMore(markdown) {
  const links = [...String(markdown || '').matchAll(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g)];
  return links.length ? links[links.length - 1][2] : '';
}

function item(ref, lhr) {
  const a = lhr.audits[ref.id];
  return {
    id: ref.id,
    title: plain(a.title),
    description: plain(a.description),
    docs: learnMore(a.description),
    displayValue: a.displayValue || '',
    score: a.score,
    mode: a.scoreDisplayMode,
    savings: a.metricSavings || {},
    group: ref.group || '',
    error: a.scoreDisplayMode === 'error' ? (a.errorMessage || 'This audit could not run.') : '',
  };
}

function performance(category, lhr) {
  const metrics = category.auditRefs.filter((r) => r.group === 'metrics').map((r) => ({ ...r, result: lhr.audits[r.id] }));
  // v12 shows insights by default too; its insight audits sit in the hidden group.
  const groupOf = (r) => (r.id.endsWith('-insight') ? 'insights' : r.group || '');
  const groups = category.auditRefs.some((r) => groupOf(r) === 'insights') ? ['insights', 'diagnostics'] : ['diagnostics'];
  const refs = category.auditRefs.filter((r) => groups.includes(groupOf(r)));
  const replaced = new Set(refs.flatMap((r) => lhr.audits[r.id].replacesAudits || []));
  const rows = refs.filter((r) => !replaced.has(r.id) && !showAsPassed(lhr.audits[r.id])).map((r) => {
    const a = lhr.audits[r.id];
    const { overall, linear } = impact(a, metrics);
    return { r, a, overall, linear, guidance: a.guidanceLevel || 1 };
  });
  rows.sort((x, y) => {
    const sx = x.a.score || 0, sy = y.a.score || 0;
    if (sx !== sy) return sx - sy;
    if (x.overall !== y.overall) return y.overall * y.guidance - x.overall * x.guidance;
    if (x.overall === 0 && y.overall === 0 && x.linear !== y.linear) return y.linear * y.guidance - x.linear * x.guidance;
    return y.guidance - x.guidance;
  });
  const ordered = groups.flatMap((g) => rows.filter((x) => groupOf(x.r) === g));
  return {
    metrics: metrics.map((m) => ({ id: m.id, acronym: m.acronym || '', title: plain(m.result.title), displayValue: m.result.displayValue || '', score: m.result.score })),
    findings: ordered.map((x) => ({ ...item(x.r, lhr), group: groupOf(x.r) })),
  };
}

function otherCategory(category, lhr) {
  const failed = category.auditRefs
    .filter((r) => r.group !== 'hidden' && !['manual', 'notApplicable'].includes(lhr.audits[r.id].scoreDisplayMode) && !showAsPassed(lhr.audits[r.id]))
    .sort((a, b) => b.weight - a.weight);
  const keys = Object.keys(lhr.categoryGroups || {});
  const rank = (g) => (g ? keys.indexOf(g) : -1);
  const grouped = [...new Set(['', ...failed.map((r) => r.group || '')])];
  // v12 renders groups in first-seen order; v13 in definition order.
  if (parseInt(lhr.lighthouseVersion, 10) >= 13) grouped.sort((a, b) => rank(a) - rank(b));
  return { metrics: [], findings: grouped.flatMap((g) => failed.filter((r) => (r.group || '') === g).map((r) => item(r, lhr))) };
}

export function explain(data) {
  const lhr = readReport(data);
  const categories = Object.entries(lhr.categories).map(([id, c]) => {
    const { metrics, findings } = id === 'performance' ? performance(c, lhr) : otherCategory(c, lhr);
    return {
      id,
      title: c.title,
      score: c.score,
      metrics,
      findings,
      groups: Object.fromEntries(Object.entries(lhr.categoryGroups || {}).map(([k, g]) => [k, g.title])),
    };
  });
  return {
    url: lhr.finalDisplayedUrl || lhr.finalUrl || lhr.requestedUrl || '',
    version: lhr.lighthouseVersion || '',
    fetchTime: lhr.fetchTime || '',
    formFactor: (lhr.configSettings && lhr.configSettings.formFactor) || '',
    warnings: (lhr.runWarnings || []).map(plain),
    runtimeError: lhr.runtimeError ? plain(lhr.runtimeError.message || lhr.runtimeError.code) : '',
    categories,
  };
}
