import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { VISITS, runVisit } = await import('../../src/assets/js/demos/the-sale-that-was-counted-twice.js');

// the queue the page shows is the queue tested
const page = readFileSync(new URL('../../src/cases/the-sale-that-was-counted-twice/index.njk', import.meta.url), 'utf8');
const code = page.split('<pre class="case-code"><code>').find((part) => part.startsWith('export function createTracker')).split('</code></pre>')[0]
  .replaceAll('&lt;', '<').replaceAll('&gt;', '>');
const { createTracker } = await import(`data:text/javascript,${encodeURIComponent(code)}`);

test('a new id on every send counts the lost reply and the reload twice', () => {
  assert.deepEqual(Object.keys(VISITS).map((key) => runVisit(key, false).count), [1, 2, 2]);
  assert.equal(runVisit('lost', false).revenue, 80);
});

test('an id from the order counts every visit once', () => {
  for (const key of Object.keys(VISITS)) assert.equal(runVisit(key, true).count, 1, key);
});

test('the queue keeps an unanswered batch and resends the same ids', async () => {
  const got = [];
  let fail = true;
  const tracker = createTracker(async (batch) => {
    got.push(batch.map((e) => e.id));
    if (fail) { fail = false; throw new Error('reply lost'); }
  });
  tracker.purchase({ number: 'A-1', amount: 40 });
  await tracker.flush();
  assert.equal(tracker.pending(), 1);
  await tracker.flush();
  assert.equal(tracker.pending(), 0);
  assert.deepEqual(got, [['purchase:A-1'], ['purchase:A-1']]);
  assert.throws(() => tracker.purchase({ number: '', amount: 1 }), /order number/);
});

test('an event added during a send is not thrown away, and sends do not overlap', async () => {
  const got = [];
  let release;
  const tracker = createTracker((batch) => new Promise((done) => { got.push(batch.map((e) => e.id)); release = done; }));
  tracker.purchase({ number: 'A-1', amount: 40 });
  const first = tracker.flush();
  tracker.purchase({ number: 'A-2', amount: 12 });
  await tracker.flush(); // already sending: does nothing
  release();
  await first;
  assert.equal(tracker.pending(), 1);
  assert.deepEqual(got, [['purchase:A-1']]);
});
