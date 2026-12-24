import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/the-helper-that-failed-quietly.js');

test('the script has 10 problems over 4 pages', () => {
  assert.equal(m.TOTAL, 10);
  assert.equal(m.PAGES.length, 4);
});

test('broken, payment times out: 6 problems, no error in the trace, one helper left open', () => {
  const runs = m.run('payment', 'timeout');
  assert.equal(m.summariseBroken(runs).headline, 'Checked the checkout: 6 problems found.');
  assert.deepEqual(m.countTrace(m.trace(runs, false)), { started: 4, closed: 3, errors: 0, open: 1 });
});

test('broken, payment gives up: the same headline, and payment shows no problems', () => {
  const s = m.summariseBroken(m.run('payment', 'gaveUp'));
  assert.equal(s.headline, 'Checked the checkout: 6 problems found.');
  assert.deepEqual(s.rows.find((r) => r.page === 'Payment'), { page: 'Payment', found: 0 });
});

test('fixed: incomplete and named, one SUBAGENT_ERROR, and a retry completes it with 10', () => {
  const runs = m.run('payment', 'timeout');
  const results = runs.map(m.toResult);
  const s = m.summariseFixed(results);
  assert.equal(s.headline, 'Incomplete: 3 of 4 pages fully checked, 6 problems found so far.');
  assert.deepEqual(s.missing, ['payment']);
  assert.equal(results.find((r) => r.page.id === 'payment').reason, 'no reply within 2 minutes');
  assert.deepEqual(m.countTrace(m.trace(runs, true)), { started: 4, closed: 4, errors: 1, open: 0 });
  assert.equal(m.summariseFixed(m.retry(results, 'payment')).headline, 'Complete: 4 of 4 pages checked, 10 problems found.');
});

test('all 12 failures: broken reads as complete in 12 and is right in 1; fixed names the page in 12', () => {
  assert.deepEqual(m.everyFailure(false), { runs: 12, claimComplete: 12, countRight: 1, named: 0 });
  assert.deepEqual(m.everyFailure(true), { runs: 12, claimComplete: 0, countRight: 1, named: 12 });
});
