import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import plugin from '../index.js';
import plugins from '../stylelint/index.js';

const manifest = JSON.parse(readFileSync(new URL('../../../src/_data/manifest.json', import.meta.url), 'utf8'));
const live = new Set(manifest.cases.filter((c) => c.status === 'live').map((c) => c.slug));
const slug = (url) => url.match(/^https:\/\/frontendcasebook\.com\/([a-z0-9-]+)\/$/)?.[1];

test('every ESLint rule links a live case, in its docs and in each message', () => {
  for (const [name, rule] of Object.entries(plugin.rules)) {
    const s = slug(rule.meta.docs.url);
    assert.ok(live.has(s), `${name}: ${rule.meta.docs.url}`);
    for (const m of Object.values(rule.meta.messages)) assert.ok(m.endsWith(`See ${rule.meta.docs.url}`), `${name}: ${m}`);
  }
});

test('every Stylelint rule links a live case', () => {
  for (const p of plugins) assert.ok(live.has(slug(p.rule.meta.url)), `${p.ruleName}: ${p.rule.meta.url}`);
});

test('the recommended config turns on every rule', () => {
  assert.deepEqual(Object.keys(plugin.configs.recommended.rules).sort(), Object.keys(plugin.rules).map((r) => `@frontendcasebook/${r}`).sort());
});

test('the plugin reports the version in package.json', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(plugin.meta.version, pkg.version);
});
