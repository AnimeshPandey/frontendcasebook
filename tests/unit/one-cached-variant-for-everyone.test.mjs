import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { ORDERS, runVisits } = await import('../../src/assets/js/demos/one-cached-variant-for-everyone.js');

// the function the page shows is the function tested
const page = readFileSync(new URL('../../src/cases/one-cached-variant-for-everyone/index.njk', import.meta.url), 'utf8');
const code = page.split('<pre class="case-code"><code>')[1].split('</code></pre>')[0];
const { serve } = await import(`data:text/javascript,${encodeURIComponent(code)}`);

test('keyed by address, the first visitor decides what both groups see', () => {
  for (const { names } of Object.values(ORDERS)) {
    const run = runVisits(names, false);
    assert.equal(run.wrong, 2);
    assert.equal(run.logged, 1);
    assert.ok(run.visits.every((v) => v.saw === run.visits[0].assigned));
  }
});

test('keyed by variant, everyone sees their own page and is counted', () => {
  for (const { names } of Object.values(ORDERS)) {
    const run = runVisits(names, true);
    assert.equal(run.wrong, 0);
    assert.equal(run.logged, 4);
  }
});

test('the function on the page builds each variant once and records every view', () => {
  const built = [];
  const seen = [];
  const tools = {
    cache: new Map(),
    assign: (visitor) => (visitor.startsWith('b') ? 'B' : 'A'),
    render: (variant) => (built.push(variant), `page ${variant}`),
    expose: (visitor, variant) => seen.push(`${visitor}:${variant}`),
  };
  const bodies = ['ben', 'asha', 'cara', 'bo'].map((visitor) => serve({ method: 'GET', url: '/pricing', visitor }, tools));
  assert.deepEqual(bodies, ['page B', 'page A', 'page A', 'page B']);
  assert.deepEqual(built, ['B', 'A']);
  assert.deepEqual(seen, ['ben:B', 'asha:A', 'cara:A', 'bo:B']);
});
