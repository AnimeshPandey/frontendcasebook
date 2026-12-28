import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/only-the-new-pages-made-sense.js');

const page = readFileSync(new URL('../../src/cases/only-the-new-pages-made-sense/index.njk', import.meta.url), 'utf8');
const block = (name) => [...page.matchAll(/<pre class="case-code"><code>([\s\S]*?)<\/code><\/pre>/g)]
  .find((match) => match[1].includes(`function ${name}(`))[1].replaceAll('&gt;', '>').replaceAll('&lt;', '<');
const load = (code) => import(`data:text/javascript,${encodeURIComponent(code)}`);

test('the demo: mixed models rank the wrong page, a rebuild ranks the right one', () => {
  assert.equal(play({ rebuilt: false }).top[0].title, 'Invoices');
  assert.equal(play({ rebuilt: true }).top[0].title, 'Refunds');
  assert.equal(play({ rebuilt: false, same: false }).error, 'different vector dimensions');
});

test('the code on the page: search runs on mixed rows, the guard refuses them', async () => {
  const { search } = await load(block('search'));
  const { rebuild, assertOneModel } = await load(block('rebuild'));
  const embedNew = (v) => [v[1], v[0]];
  const rows = [
    { title: 'Refunds', model: 'old', text: [1, 0], vector: [1, 0] },
    { title: 'Invoices', model: 'old', text: [0, 1], vector: [0, 1] },
  ];
  assert.deepEqual(search(rows, embedNew([1, 0]), 1), ['Invoices']);
  assert.throws(() => assertOneModel(rows, 'new'), /Refunds was embedded by old/);
  const rebuilt = rebuild(rows, embedNew, 'new');
  assertOneModel(rebuilt, 'new');
  assert.deepEqual(search(rebuilt, embedNew([1, 0]), 1), ['Refunds']);
});
