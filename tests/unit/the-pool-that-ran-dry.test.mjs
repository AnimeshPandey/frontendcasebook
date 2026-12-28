import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-pool-that-ran-dry.js');

const page = readFileSync(new URL('../../src/cases/the-pool-that-ran-dry/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export async function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  return (await import(`data:text/javascript,${encodeURIComponent(code)}`))[name];
};

// A pool that only counts how many connections are out.
function pool() {
  const state = { out: 0, queries: 0 };
  const query = async () => void state.queries++;
  return {
    state,
    connect: async () => (state.out++, { query, release: () => state.out-- }),
    query,
  };
}

test('the demo: a slow provider empties the pool only when the connection is held', () => {
  assert.deepEqual(play({ release: false }), { pages: 600, pagesFailed: 325, checkouts: 120, checkoutsFailed: 40 });
  assert.equal(play({ release: false, slow: false }).pagesFailed, 0);
  assert.equal(play({ release: true }).pagesFailed, 0);
  assert.equal(play({ release: true }).checkoutsFailed, 0);
});

test('the code on the page: what is held while the charge is pending', async () => {
  const held = async (name) => {
    const fake = pool();
    let during;
    const payment = { charge: async () => (during = fake.state.out) };
    await (await shown(name))(fake, payment, { id: 1 });
    assert.equal(fake.state.out, 0);
    assert.equal(fake.state.queries, 2);
    return during;
  };
  assert.equal(await held('checkout'), 1);
  assert.equal(await held('checkoutShort'), 0);
});
