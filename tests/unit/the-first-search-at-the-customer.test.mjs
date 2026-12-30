import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-first-search-at-the-customer.js');

const page = readFileSync(new URL('../../src/cases/the-first-search-at-the-customer/index.njk', import.meta.url), 'utf8');
const blocks = [...page.matchAll(/<pre class="case-code"><code>([\s\S]*?)<\/code><\/pre>/g)].map((match) => match[1]);
const load = (code) => import(`data:text/javascript,${encodeURIComponent(code)}`);

const index = { nearest: (vector) => [`document near ${vector}`] };

// A model hub that a closed network cannot reach, and a release that may or may not hold the file.
function loader({ closed = true, included = true } = {}) {
  const calls = [];
  const loadModel = async (name, { allowRemote = true } = {}) => {
    calls.push({ name, allowRemote });
    if (!included && !allowRemote) throw new Error('No file for embedder in the release');
    if (!included && closed) throw new Error('connect ETIMEDOUT model hub');
    return { embed: async (text) => text.length };
  };
  return { loadModel, calls };
}

test('the demo finds a missing model at the deploy only when it loads at start', () => {
  assert.equal(play({ shipped: false }).noticed, 'by the first user');
  assert.equal(play({ shipped: false, closed: false }).noticed, 'nothing to notice');
  assert.equal(play({ shipped: false, included: true }).search, 'answered');
  assert.equal(play({ shipped: true, included: true }).search, 'answered');
  assert.equal(play({ shipped: true }).noticed, 'during the deploy');
});

test('the first code on the page is healthy before it has a model, and fails at the first search', async () => {
  const { createSearch } = await load(blocks[0]);
  const { loadModel, calls } = loader({ included: false });
  const search = createSearch({ loadModel, index });
  assert.equal(search.healthy(), true);
  assert.equal(calls.length, 0);
  await assert.rejects(search.search('holiday'), /ETIMEDOUT/);
  assert.equal(search.healthy(), true);
});

test('the second code on the page loads before it exists, and never asks the hub', async () => {
  const { createSearch } = await load(blocks[1]);
  const { loadModel, calls } = loader();
  const search = await createSearch({ loadModel, index });
  assert.deepEqual(calls, [{ name: 'embedder', allowRemote: false }]);
  assert.deepEqual(await search.search('holiday'), ['document near 7']);
  assert.equal(calls.length, 1);
});

test('the second code fails the start when the file is missing or the load never ends', async () => {
  const { createSearch } = await load(blocks[1]);
  const { loadModel } = loader({ included: false });
  await assert.rejects(createSearch({ loadModel, index }), /No file for embedder/);
  await assert.rejects(createSearch({ loadModel: () => new Promise(() => {}), index, timeoutMs: 20 }), /not ready in 20 ms/);
  const hangs = async () => ({ embed: () => new Promise(() => {}) });
  await assert.rejects(createSearch({ loadModel: hangs, index, timeoutMs: 20 }), /not ready in 20 ms/);
});
