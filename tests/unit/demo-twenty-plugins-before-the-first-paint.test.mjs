import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/twenty-plugins-before-the-first-paint.js');
const row = (n, kind) => {
  const r = m.startup(n, kind);
  return [r.firstPaint, r.fileReady, r.activated, r.activationMs, r.longTasks, r.slowestCommand];
};

test("the book's table for 20 plugins: first paint, file ready, activated, work, long tasks, command wait", () => {
  assert.deepEqual(row(20, 'eager'), [1774, 1774, 20, 1474, 0, 0]);
  assert.deepEqual(row(20, 'event'), [591, 591, 14, 1102, 7, 133]);
  assert.deepEqual(row(20, 'paintFirst'), [300, 591, 14, 1102, 10, 133]);
  assert.deepEqual(row(20, 'afterStartup'), [300, 591, 20, 1474, 13, 0]);
});

test('4 plugins serve the opened file, 10 see a command, 6 go unused; the largest activation is 133 ms', () => {
  const { plugins } = m.startup(20, 'eager');
  assert.deepEqual(m.usage(plugins), { file: 4, commanded: 10, unused: 6 });
  assert.equal(Math.max(...plugins.map((p) => p.cost)), 133);
  assert.equal(m.SCALE_MS, 1774);
});

test('every install delays the first paint only when all plugins activate at startup', () => {
  for (let n = 2; n <= 20; n++) {
    assert.ok(m.startup(n, 'eager').firstPaint > m.startup(n - 1, 'eager').firstPaint);
    assert.equal(m.startup(n, 'paintFirst').firstPaint, 300);
  }
});

test('the drawn schedule agrees with activationRun for every policy and install count', () => {
  for (let n = 1; n <= 20; n++) for (const a of m.ACTIVATION) {
    const r = m.startup(n, a.kind);
    assert.equal(r.log.length, r.activated);
    assert.equal(r.log.reduce((s, e) => s + e.end - e.start, 0), r.activationMs);
    assert.equal(r.log.filter((e) => e.afterPaint && e.end - e.start > m.LONG_TASK_MS).length, r.longTasks);
  }
});
