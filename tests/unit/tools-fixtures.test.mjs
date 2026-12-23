import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { worstCases, LONG, TOKEN } from '../../src/assets/js/tools/fixtures.mjs';

const sample = JSON.parse(readFileSync(new URL('../fixtures/tools/fixtures/cases.json', import.meta.url), 'utf8'));
const by = (name) => worstCases(sample).find((v) => v.name === name).data;

test('thirteen variants, each the same shape as the sample', () => {
  const all = worstCases(sample);
  assert.equal(all.length, 13);
  const keys = (x) => JSON.stringify(Object.keys(x[0]));
  for (const v of all.filter((x) => x.name !== 'No items')) assert.equal(keys(v.data), keys(sample), v.name);
  assert.deepEqual(all.find((x) => x.name === 'No items').data, []);
});

test('long text, tokens, numbers and dates land in the right fields', () => {
  assert.ok(LONG.length > 100 && !/\s/.test(TOKEN) && TOKEN.length >= 80);
  const long = by('Long text')[0];
  assert.equal(long.title, LONG);
  assert.equal(long.slug, TOKEN);
  assert.equal(long.publishedAt, sample[0].publishedAt);
  assert.equal(by('Huge numbers')[0].wave, 123456789012);
  assert.equal(by('Negative numbers')[0].readMin, -sample[0].readMin);
  assert.deepEqual(by('Empty')[0].audienceLevels, []);
  assert.equal(by('Empty')[0].flagship, false);
  assert.deepEqual(by('Far dates').map((c) => c.publishedAt), ['1970-01-01T00:00:00Z', '9999-12-31T23:59:59Z', '1970-01-01T00:00:00Z']);
  assert.ok(Object.values(by('Nulls')[0]).every((x) => x === null || (Array.isArray(x) && x.every((y) => y === null))));
});

test('40 items keeps IDs unique, and nested lists stay short', () => {
  const many = by('40 items');
  assert.equal(many.length, 40);
  assert.equal(new Set(many.map((c) => c.slug)).size, 40);
  assert.equal(many[0].audienceLevels.length, 3);
  assert.equal(by('One item').length, 1);
});

test('a bare value is refused with a reason', () => {
  assert.throws(() => worstCases(42), /JSON object or array/);
  assert.throws(() => worstCases(null), /JSON object or array/);
});
