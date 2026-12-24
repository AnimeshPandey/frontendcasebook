import test from 'node:test';
import assert from 'node:assert/strict';
import { lighthouserc, DEFAULTS } from '../../src/assets/js/tools/budget.mjs';

const EXAMPLE = { ...DEFAULTS, runs: '5', lcp: '2500', cls: '0.1', script: '200', css: '100' };

test('the form starts empty: no budgets, and Lighthouse CI\'s own three runs', () => {
  const { config, warnings } = lighthouserc(DEFAULTS);
  assert.deepEqual(warnings, []);
  assert.deepEqual(config.ci.collect, { url: ['http://localhost:8080/'], numberOfRuns: 3 });
  assert.deepEqual(config.ci.assert.assertions, {});
});

test('the bundle-budget case\'s example: 200 KB of script, 100 KB of CSS, LCP 2.5 s, plus CLS 0.1', () => {
  const { config, warnings } = lighthouserc(EXAMPLE);
  assert.deepEqual(warnings, []);
  assert.deepEqual(config.ci.collect, { url: ['http://localhost:8080/'], numberOfRuns: 5 });
  assert.deepEqual(config.ci.assert.assertions, {
    'largest-contentful-paint': ['error', { maxNumericValue: 2500, aggregationMethod: 'median' }],
    'cumulative-layout-shift': ['error', { maxNumericValue: 0.1, aggregationMethod: 'median' }],
    'resource-summary:script:size': ['error', { maxNumericValue: 204800, aggregationMethod: 'median' }],
    'resource-summary:stylesheet:size': ['error', { maxNumericValue: 102400, aggregationMethod: 'median' }],
  });
});

test('desktop sets the preset, empty fields are left out, and warn is passed through', () => {
  const { config } = lighthouserc({ ...EXAMPLE, preset: 'desktop', level: 'warn', script: '', tbt: '300', thirdParty: '0' });
  assert.deepEqual(config.ci.collect.settings, { preset: 'desktop' });
  const a = config.ci.assert.assertions;
  assert.equal(a['resource-summary:script:size'], undefined);
  assert.deepEqual(a['total-blocking-time'], ['warn', { maxNumericValue: 300, aggregationMethod: 'median' }]);
  assert.deepEqual(a['resource-summary:third-party:count'], ['warn', { maxNumericValue: 0, aggregationMethod: 'median' }]);
});

test('urls are one per line, blanks dropped, and a line that is not a web address is flagged', () => {
  const { config, warnings } = lighthouserc({ ...EXAMPLE, urls: ' http://localhost:8080/\n\n/pricing\nhttps://example.com/a ' });
  assert.deepEqual(config.ci.collect.url, ['http://localhost:8080/', '/pricing', 'https://example.com/a']);
  assert.deepEqual(warnings.map((w) => w.id), ['url']);
});

test('budgets looser than the good thresholds, a single run and no urls are flagged', () => {
  const { warnings } = lighthouserc({ ...EXAMPLE, urls: '', lcp: '4000', cls: '0.25', runs: '1' });
  assert.deepEqual(warnings.map((w) => w.id), ['no-url', 'lcp', 'cls', 'runs']);
});

test('a value that is not a number is flagged and left out', () => {
  const { config, warnings } = lighthouserc({ ...EXAMPLE, css: 'lots' });
  assert.equal(config.ci.assert.assertions['resource-summary:stylesheet:size'], undefined);
  assert.deepEqual(warnings.map((w) => w.id), ['number']);
});
