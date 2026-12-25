import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Page = require('../../src/report-map-md.11ty.js');
const toolCases = require('../../src/_data/toolCases.js');
const { cases } = require('../../src/_data/manifest.json');
const live = new Set(cases.filter((c) => c.status === 'live').map((c) => `https://frontendcasebook.com/${c.slug}/`));
const text = new Page().render({ site: { url: 'https://frontendcasebook.com/' }, toolCases });

test('every mapped finding is listed, and every link is a live case', () => {
  for (const tool of ['lighthouse', 'har', 'headers', 'bundle', 'trace']) {
    for (const id of Object.keys(toolCases[tool])) assert.match(text, new RegExp(`(^- ${id}|\\(${id}\\)):`, 'm'), `${tool}:${id}`);
  }
  const links = [...text.matchAll(/\]\((https:[^)]+)\)/g)].map((m) => m[1]);
  assert.ok(links.length > 80);
  assert.deepEqual(links.filter((u) => !live.has(u)), []);
  assert.equal(text.match(/^- \[/gm).length, toolCases.errors.groups.length);
});

test('every non-Lighthouse finding says what to look for in the file', () => {
  assert.doesNotMatch(text, /^- ([a-z-]+) \(\1\):/m);
});
