import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const map = require('../../lib/tool-cases.json');
const tools = require('../../src/_data/tools.json');
const { cases } = require('../../src/_data/manifest.json');
const axe = require('axe-core');
const live = new Set(cases.filter((c) => c.status === 'live').map((c) => c.slug));
const audits = new Set([12, 13].flatMap((n) => Object.keys(require(`../fixtures/tools/lighthouse-${n}.json`).audits)));

test('every finding links to a live case', () => {
  for (const [tool, m] of Object.entries(map)) for (const [id, slug] of Object.entries(m)) assert.ok(live.has(slug), `${tool} ${id} → ${slug} is not live`);
});

test('mapped ids are real axe rules and Lighthouse audits', () => {
  const rules = new Set(axe.getRules().map((r) => r.ruleId));
  for (const id of Object.keys(map.axe)) assert.ok(rules.has(id), `axe has no rule ${id}`);
  for (const id of Object.keys(map.lighthouse)) assert.ok(audits.has(id), `Lighthouse 12 and 13 have no audit ${id}`);
});

test('HAR finding ids are ones the HAR doctor reports', async () => {
  const { ORDER } = await import('../../src/assets/js/tools/har.mjs');
  for (const id of Object.keys(map.har)) assert.ok(ORDER.includes(id), `no HAR finding ${id}`);
});

test('headers and bundle finding ids are ones those tools report', async () => {
  const { ORDER: headers } = await import('../../src/assets/js/tools/headers.mjs');
  const { ORDER: bundle } = await import('../../src/assets/js/tools/bundle.mjs');
  for (const id of Object.keys(map.headers)) assert.ok(headers.includes(id), `no headers finding ${id}`);
  for (const id of Object.keys(map.bundle)) assert.ok([...bundle, 'removed', 'largest'].includes(id), `no bundle finding ${id}`);
});

test('each tool names the live cases its own build uses', () => {
  for (const t of Object.values(tools)) {
    assert.ok(t.builtWith.length > 0, t.slug);
    for (const b of t.builtWith) assert.ok(live.has(b.slug) && b.how, `${t.slug} built with ${b.slug}`);
  }
});

test('each log signature is quoted by the live case it links to', () => {
  const symptoms = require('../../src/_data/symptoms.json');
  for (const { match, slug } of require('../../lib/log-signatures.json')) {
    assert.ok(live.has(slug), `${slug} is not live`);
    const text = readFileSync(new URL(`../../src/cases/${slug}/index.njk`, import.meta.url), 'utf8') + JSON.stringify(symptoms[slug] || []);
    assert.ok(text.toLowerCase().includes(match.toLowerCase()), `${slug} never says "${match}"`);
  }
});

test('each predict snippet links the live case its bank entry names', async () => {
  const { BANK } = await import('../../src/assets/js/tools/predict-bank.mjs');
  assert.deepEqual(Object.keys(map.predict).sort(), BANK.map((s) => s.id).sort());
  for (const s of BANK) assert.equal(map.predict[s.id], s.case, s.id);
});

test('names, focus and cascade finding ids are ones their tools report', async () => {
  const { ORDER: names } = await import('../../src/assets/js/tools/names.mjs');
  const { ORDER: focus } = await import('../../src/assets/js/tools/focus.mjs');
  const { FINDINGS: cascade } = await import('../../src/assets/js/tools/cascade.mjs');
  for (const id of Object.keys(map.names)) assert.ok(names.includes(id), `no name finding ${id}`);
  for (const id of Object.keys(map.focus)) assert.ok(focus.includes(id), `no focus finding ${id}`);
  for (const id of Object.keys(map.cascade)) assert.ok(cascade.includes(id), `no cascade finding ${id}`);
});

test('trace finding ids are ones the trace explainer reports', async () => {
  const { ORDER } = await import('../../src/assets/js/tools/trace.mjs');
  assert.deepEqual(Object.keys(map.trace).sort(), [...ORDER].sort());
});

test('images, fonts and pseudo finding ids are ones those tools report', async () => {
  const { ORDER: images } = await import('../../src/assets/js/tools/images.mjs');
  const { ORDER: pseudo } = await import('../../src/assets/js/tools/icu.mjs');
  for (const id of Object.keys(map.images)) assert.ok([...images, 'dimensions', 'lcp', 'lazy'].includes(id), `no images finding ${id}`);
  for (const id of Object.keys(map.pseudo)) assert.ok(pseudo.includes(id), `no pseudo finding ${id}`);
  assert.deepEqual(Object.keys(map.fonts), ['font-swap']);
});

test('the state sorter maps every kind to a case', async () => {
  const { KINDS } = await import('../../src/assets/js/tools/state.mjs');
  assert.deepEqual(Object.keys(map.state).sort(), Object.keys(KINDS).sort());
});

test('converter case ids are ones the converters report', () => {
  const known = ['jwt:storage', 'jwt:alg-none', 'jwt:expired', 'jwt:no-exp', 'curl:cookie', 'curl:preflight', 'curl:dropped', 'types:runtime', 'jsx:inline-handler', 'jsx:default-value', 'jsx:script', 'svg:script', 'svg:no-name', 'svg:viewbox'];
  for (const id of Object.keys(map.convert)) assert.ok(known.includes(id), id);
});
