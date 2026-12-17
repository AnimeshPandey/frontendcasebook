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
