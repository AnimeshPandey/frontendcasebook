import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const demo = (slug) => import(`../../src/assets/js/demos/${slug}.js`);

test('fake-loading-progress: every study bar starts at 0, ends at 1 and stays on the track', async () => {
  const { BARS, lead } = await demo('fake-loading-progress');
  assert.equal(BARS.length, 9);
  assert.equal(lead, 6);
  for (const { name, f } of BARS) {
    assert.ok(Math.abs(f(0)) < 0.01, `${name} starts at ${f(0)}`);
    assert.ok(Math.abs(f(1) - 1) < 1e-9, `${name} ends at ${f(1)}`);
    for (let x = 0; x <= 1; x += 0.01) assert.ok(f(x) > -0.01 && f(x) < 1.01, `${name} leaves the track at ${x}`);
  }
});

test('bundle-analyzer-chunk: boxes fill the map by size, and the checks trip where the case says', async () => {
  const { model, MAX } = await demo('bundle-analyzer-chunk');
  assert.equal(model(1).total, 210);
  assert.equal(Math.round(model(MAX).total), 380);
  for (const n of [1, 64, MAX]) {
    const { boxes, total } = model(n);
    for (const b of boxes) assert.ok(Math.abs(b.w * b.h - b.kb / total) < 1e-9, `${b.name} at ${n}`);
    assert.ok(boxes.every((b) => b.x + b.w < 1 + 1e-9 && b.y + b.h < 1 + 1e-9));
  }
  const first = (check) => Array.from({ length: MAX }, (_, i) => i + 1).find((n) => model(n)[check]);
  assert.deepEqual(['grew', 'biggest', 'overBudget'].map(first), [13, 65, 107]);
});
