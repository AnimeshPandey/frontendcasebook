import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-import-that-swapped-day-and-month.js');

const page = readFileSync(new URL('../../src/cases/the-import-that-swapped-day-and-month/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  return (await import(`data:text/javascript,${encodeURIComponent(code)}`))[name];
};

test('the demo: guessing stores two wrong and rejects one, declaring is right', () => {
  assert.deepEqual([play({ declared: false }).wrong, play({ declared: false }).rejected], [2, 1]);
  assert.deepEqual([play({ declared: false, small: true }).wrong, play({ declared: false, small: true }).rejected], [2, 0]);
  assert.deepEqual([play({ declared: true }).wrong, play({ declared: true }).rejected], [0, 0]);
});

test('the converter on the page reads day first text month first', async () => {
  const toDate = await shown('toDate');
  const read = toDate('03/04/2026');
  assert.deepEqual([read.getDate(), read.getMonth()], [4, 2]);
  assert.equal(toDate('25/04/2026'), null);
});

test('the strict parser follows the declared order and refuses the rest', async () => {
  const parseDate = await shown('parseDate');
  assert.equal(parseDate('03/04/2026', 'day-first'), '2026-04-03');
  assert.equal(parseDate('03/04/2026', 'month-first'), '2026-03-04');
  assert.equal(parseDate(' 25/04/2026 ', 'day-first'), '2026-04-25');
  for (const bad of ['31/04/2026', '29/02/2026', '25/04/2026 10:00', '2026-04-03', '3/4/26', '01/01/0026', '']) {
    assert.equal(parseDate(bad, 'day-first'), null, bad);
  }
  assert.throws(() => parseDate('03/04/2026', 'dayfirst'));
  assert.throws(() => parseDate('03/04/2026'));
});

test('the column check only answers when one order is impossible', async () => {
  const orderOf = await shown('orderOf');
  assert.equal(orderOf(['03/04/2026', '25/04/2026']), 'day-first');
  assert.equal(orderOf(['04/25/2026', '01/02/2026']), 'month-first');
  assert.equal(orderOf(['03/04/2026', '11/12/2026']), 'ask');
  assert.equal(orderOf(['25/04/2026', '04/25/2026']), 'ask');
  for (const column of [['25/04/2026', '2026-04-03'], ['99/04/2026'], ['45000', '25/04/2026'], ['00/04/2026'], []]) {
    assert.equal(orderOf(column), 'ask', String(column));
  }
});
