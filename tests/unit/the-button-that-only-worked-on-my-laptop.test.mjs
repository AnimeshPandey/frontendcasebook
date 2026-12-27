import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { VISITORS, outcome, served } = await import('../../src/assets/js/demos/the-button-that-only-worked-on-my-laptop.js');

// the function the page shows is the function tested
const page = readFileSync(new URL('../../src/cases/the-button-that-only-worked-on-my-laptop/index.njk', import.meta.url), 'utf8');
const code = page.split('<pre class="case-code"><code>')[1].split('</code></pre>')[0].replaceAll('&amp;', '&');
const { summarize } = await import(`data:text/javascript,${encodeURIComponent(code)}`);

const fake = (state, run = async () => 'short', freed = []) => ({
  availability: async () => state,
  create: async () => ({ summarize: run, destroy: () => freed.push(true) }),
});
const server = async () => 'from the server';

test('assuming the model is there serves one visitor, asking first serves all four', () => {
  assert.equal(served(false), 1);
  assert.equal(served(true), 4);
  assert.equal(outcome('you', true).text, 'A summary, made on the device.');
});

test('the function on the page takes the device path only when the model is ready', async () => {
  for (const { state } of Object.values(VISITORS)) {
    const result = await summarize('long text', { ai: state === null ? undefined : fake(state), server });
    assert.equal(result.ran, state === 'available' ? 'device' : 'server', String(state));
  }
  assert.equal((await summarize('t', { ai: fake('downloading'), server })).ran, 'server');
});

test('a model that fails still gives the visitor a summary, and is freed', async () => {
  const freed = [];
  const broken = fake('available', async () => { throw new Error('model gone'); }, freed);
  assert.deepEqual(await summarize('t', { ai: broken, server }), { summary: 'from the server', ran: 'server' });
  assert.equal(freed.length, 1);
  const refuses = { availability: async () => { throw new Error('UnknownError'); } };
  assert.equal((await summarize('t', { ai: refuses, server })).ran, 'server');
});
