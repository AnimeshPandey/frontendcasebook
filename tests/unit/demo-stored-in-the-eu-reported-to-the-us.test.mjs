import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/stored-in-the-eu-reported-to-the-us.js');
const vs = m.sample();

test("the book's four setups: 2,450.8, 850.7, 41.9 and 8.5 per 1,000 views; 70.1% debuggable with scrubbing", () => {
  const rows = m.TELEMETRY.map((p) => m.telemetry(vs, p)).map((r) => [r.outside.toFixed(1), r.debuggable.toFixed(1)]);
  assert.deepEqual(rows, [['2450.8', '100.0'], ['850.7', '100.0'], ['41.9', '70.1'], ['8.5', '100.0']]);
  assert.equal(m.f1(m.telemetry(vs, m.BROKEN).outside), '2,450.8');
});

test('per tool, the counts add up to the totals, and only the two tools without an EU region send any out', () => {
  for (const p of m.TELEMETRY) {
    const left = m.perTool(vs, p).reduce((s, t) => s + t.left, 0);
    assert.equal((left / m.VIEWS) * 1000, m.telemetry(vs, p).outside);
  }
  const pick = (p) => m.perTool(vs, p).map((t) => t.left);
  assert.deepEqual(pick(m.BROKEN), [19938, 29892, 80123, 10182, 100000, 4946]);
  assert.deepEqual(pick(m.TELEMETRY[1]), [0, 0, 80123, 0, 0, 4946]);
  assert.deepEqual(pick(m.FIXED), [0, 0, 796, 0, 0, 55]);
  assert.deepEqual(m.perTool(vs, m.FIXED).map((t) => t.token), [0, 0, 79327, 0, 0, 4891]);
});

test('page view 22: four events carry personal data; all four leave in the broken setup, none in the fixed one', () => {
  const i = m.followIndex(vs);
  assert.equal(i, 21);
  const fates = (p) => m.TOOLS.map((_, k) => m.fate(vs[i], k, p));
  assert.deepEqual(fates(m.BROKEN), ['left', 'left', 'left', 'none', 'left', 'none']);
  assert.deepEqual(fates(m.FIXED), ['kept', 'kept', 'token', 'none', 'kept', 'none']);
});
