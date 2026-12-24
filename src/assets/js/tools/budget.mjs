export const DEFAULTS = { urls: 'http://localhost:8080/', preset: 'mobile', runs: '5', level: 'error', lcp: '2500', cls: '0.1', tbt: '', script: '200', css: '100', image: '', font: '', total: '', thirdParty: '' };

export const FIELDS = [
  ['lcp', 'largest-contentful-paint', 1, 'Largest Contentful Paint'],
  ['cls', 'cumulative-layout-shift', 1, 'Cumulative Layout Shift'],
  ['tbt', 'total-blocking-time', 1, 'Total Blocking Time'],
  ['script', 'resource-summary:script:size', 1024, 'Script'],
  ['css', 'resource-summary:stylesheet:size', 1024, 'CSS'],
  ['image', 'resource-summary:image:size', 1024, 'Images'],
  ['font', 'resource-summary:font:size', 1024, 'Fonts'],
  ['total', 'resource-summary:total:size', 1024, 'Everything'],
  ['thirdParty', 'resource-summary:third-party:count', 1, 'Third-party requests'],
];

export function lighthouserc(o) {
  const warnings = [];
  const url = String(o.urls || '').split('\n').map((s) => s.trim()).filter(Boolean);
  if (!url.length) warnings.push({ id: 'no-url', text: 'Add at least one address for Lighthouse to load.' });
  const odd = url.filter((u) => !/^https?:\/\//.test(u));
  if (odd.length) warnings.push({ id: 'url', text: `${odd.join(', ')} ${odd.length === 1 ? 'is' : 'are'} not a full address. Lighthouse CI needs http:// or https://, or a staticDistDir in place of url.` });
  const assertions = {};
  const bad = [];
  for (const [key, audit, scale, label] of FIELDS) {
    const raw = String(o[key] ?? '').trim();
    if (!raw) continue;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) {
      bad.push(label);
      continue;
    }
    assertions[audit] = [o.level, { maxNumericValue: Math.round(n * scale * 1000) / 1000, aggregationMethod: 'median' }];
  }
  if (Number(o.lcp) > 2500) warnings.push({ id: 'lcp', text: `An LCP budget of ${o.lcp} ms passes pages that web.dev rates worse than good (2,500 ms).` });
  if (Number(o.cls) > 0.1) warnings.push({ id: 'cls', text: `A CLS budget of ${o.cls} passes pages that web.dev rates worse than good (0.1).` });
  if (Number(o.runs) < 3) warnings.push({ id: 'runs', text: 'One run is noisy: in chapter 55\'s model, a single run alarmed on 25.0% of builds that changed nothing.' });
  if (bad.length) warnings.push({ id: 'number', text: `${bad.join(', ')}: use a number, or leave it empty to skip.` });
  const collect = { url, numberOfRuns: Math.max(1, Math.round(Number(o.runs) || 1)) };
  if (o.preset === 'desktop') collect.settings = { preset: 'desktop' };
  return { config: { ci: { collect, assert: { assertions } } }, warnings };
}
