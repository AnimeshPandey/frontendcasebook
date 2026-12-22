import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { explain, readReport, logNormalScore } from '../../src/assets/js/tools/lighthouse.mjs';

const require = createRequire(import.meta.url);
const report = (n) => require(`../fixtures/tools/lighthouse-${n}.json`);

// Read from the HTML report Lighthouse wrote in the same run as each fixture.
const REPORT_ORDER = {
  12: {
    'performance': ['cache-insight', 'render-blocking-insight', 'image-delivery-insight', 'legacy-javascript-insight', 'lcp-discovery-insight', 'network-dependency-tree-insight', 'viewport-insight', 'cls-culprits-insight', 'lcp-breakdown-insight', 'unused-javascript', 'unused-css-rules', 'legacy-javascript', 'bootup-time', 'mainthread-work-breakdown', 'long-tasks'],
    'accessibility': ['button-name', 'image-alt', 'input-button-name', 'link-name', 'color-contrast', 'html-has-lang', 'list', 'target-size'],
    'best-practices': ['viewport', 'font-size', 'errors-in-console', 'js-libraries', 'valid-source-maps', 'csp-xss', 'has-hsts', 'origin-isolation', 'clickjacking-mitigation', 'trusted-types-xss'],
    'seo': ['meta-description', 'image-alt'],
  },
  13: {
    'performance': ['render-blocking-insight', 'cache-insight', 'image-delivery-insight', 'legacy-javascript-insight', 'lcp-discovery-insight', 'network-dependency-tree-insight', 'viewport-insight', 'cls-culprits-insight', 'lcp-breakdown-insight', 'unused-javascript', 'unused-css-rules', 'unsized-images', 'bootup-time', 'mainthread-work-breakdown', 'long-tasks'],
    'accessibility': ['button-name', 'image-alt', 'input-button-name', 'link-name', 'target-size', 'landmark-one-main', 'color-contrast', 'list', 'html-has-lang'],
    'best-practices': ['csp-xss', 'has-hsts', 'origin-isolation', 'clickjacking-mitigation', 'trusted-types-xss', 'errors-in-console', 'js-libraries', 'valid-source-maps', 'baseline'],
    'seo': ['meta-description', 'image-alt'],
    'agentic-browsing': ['agent-accessibility-tree'],
  },
};

for (const n of [12, 13]) {
  test(`Lighthouse ${n}: findings come in the report's own order, category by category`, () => {
    const out = explain(report(n));
    assert.equal(out.version.split('.')[0], String(n));
    for (const c of out.categories) assert.deepEqual(c.findings.map((f) => f.id), REPORT_ORDER[n][c.id] || [], c.id);
  });
}

test('a PageSpeed Insights response is read through its lighthouseResult', () => {
  const lhr = report(13);
  assert.equal(readReport({ lighthouseResult: lhr, loadingExperience: {} }), lhr);
  assert.deepEqual(explain({ lighthouseResult: lhr }).categories.map((c) => c.id), explain(lhr).categories.map((c) => c.id));
});

test('files that are not a Lighthouse report are refused with a reason', () => {
  assert.throws(() => readReport({ violations: [] }), /not a Lighthouse report/);
  assert.throws(() => readReport({ steps: [] }), /user-flow/);
  assert.throws(() => readReport(null), /not a Lighthouse report/);
});

test('finding text drops Markdown and keeps the docs link', () => {
  const f = explain(report(13)).categories.find((c) => c.id === 'accessibility').findings.find((x) => x.id === 'image-alt');
  assert.doesNotMatch(f.title + f.description, /\]\(|`/);
  assert.match(f.docs, /^https:\/\//);
});

test('the log-normal score matches Lighthouse at its control points', () => {
  const lcp = { p10: 2500, median: 4000 };
  assert.equal(logNormalScore(lcp, 2500), 0.9);
  assert.equal(logNormalScore(lcp, 4000), 0.5);
  assert.equal(logNormalScore(lcp, 0), 1);
  assert.ok(logNormalScore(lcp, 1000) > 0.9 && logNormalScore(lcp, 9000) < 0.5);
});
