import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-message-that-stopped-the-queue.js');

const page = readFileSync(new URL('../../src/cases/the-message-that-stopped-the-queue/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  return (await import(`data:text/javascript,${encodeURIComponent(code.replaceAll('&lt;', '<'))}`))[name];
};

const invoices = () => Array.from({ length: 100 }, (_, i) => ({ body: { n: i + 1 } }));
const send = (sent) => (body) => {
  if (body.n === 37) throw new Error('no email address');
  sent.push(body.n);
};

test('the demo: one bad message stops the queue, a limit moves it aside', () => {
  assert.deepEqual(play({ limit: false }), { sent: 36, aside: 0, waiting: 64, attempts: 1000 });
  assert.deepEqual(play({ limit: true }), { sent: 99, aside: 1, waiting: 0, attempts: 102 });
  assert.equal(play({ limit: true, passing: true }).sent, 100);
});

test('the code on the page: front of the queue against a limit', async () => {
  const work = await shown('work');
  const workWithLimit = await shown('workWithLimit');
  const stuck = invoices();
  const first = [];
  assert.equal(work(stuck, send(first)), 64);
  assert.equal(work(stuck, send(first)), 64);
  assert.equal(first.length, 36);

  const sent = [];
  const dead = [];
  workWithLimit(invoices(), send(sent), dead);
  assert.equal(sent.length, 99);
  assert.deepEqual(dead, [{ body: { n: 37 }, tries: 3, reason: 'no email address' }]);
});
