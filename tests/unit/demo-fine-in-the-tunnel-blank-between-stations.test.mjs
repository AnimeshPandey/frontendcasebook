import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/fine-in-the-tunnel-blank-between-stations.js');
const run = (id) => m.htmlRun(m.loads(), m.strategy(id));
const row = (id) => Object.values(run(id)).slice(0, 4);

test("the book's table: p75, p99, error pages and older-release pages over 10,000 loads", () => {
  assert.deepEqual(row('none'), [419, 30000, 799, 0]);
  assert.deepEqual(row('network'), [453, 30080, 0, 163]);
  assert.deepEqual(row('timeout'), [453, 3080, 0, 163]);
  assert.deepEqual(row('preload'), [419, 3080, 0, 163]);
  assert.deepEqual(row('cache'), [80, 80, 0, 1973]);
});

test('487 lie-fi loads wait 30,020 to 30,080 ms with no timeout, 3,020 to 3,080 ms with one', () => {
  assert.deepEqual(run('network').lieFi, { count: 487, min: 30020, max: 30080 });
  assert.deepEqual(run('preload').lieFi, { count: 487, min: 3020, max: 3080 });
});

test('offline loads open from the cache within 130 ms in the broken worker', () => {
  const off = m.loads().filter((v) => v.net === 'offline').map((v) => m.htmlLoad(v, m.strategy('network')));
  assert.deepEqual([off.length, Math.max(...off.map((x) => x.ms)), off.every((x) => x.from === 'cache')], [312, 130, true]);
});

test('every timeline ends where the model does, and the first lie-fi load is load 52', () => {
  for (const v of m.loads().slice(0, 500)) for (const id of ['network', 'timeout', 'preload', 'cache']) {
    const t = m.timeline(v, m.strategy(id));
    assert.equal(t.ms, m.htmlLoad(v, m.strategy(id)).ms);
    assert.ok(t.steps.every(([at]) => at <= t.ms));
  }
  assert.equal(m.loads().findIndex((v) => v.net === 'lie-fi') + 1, 52);
});
