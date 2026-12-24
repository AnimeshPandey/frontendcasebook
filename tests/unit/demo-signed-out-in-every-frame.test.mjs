import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/signed-out-in-every-frame.js');

test('the book model: its own cookie leaves 37.8% of visits signed out at 0.19 sign-ins per reader', () => {
  const d = m.day(m.READERS, 'cookie');
  assert.deepEqual([d.readers, d.visits, d.signedOut, d.signIns, d.prompts], [10000, 34837, 13160, 1929, 0]);
  assert.deepEqual([d.pct.toFixed(1), d.perReader.toFixed(2), d.signedInReaders, d.strangers], ['37.8', '0.19', 6898, 2614]);
});

test('partitioned: none signed out at 3.48 sign-ins; storage access: none at 1.63 sign-ins and prompts', () => {
  const p = m.day(m.READERS, 'partitioned');
  const a = m.day(m.READERS, 'access');
  assert.deepEqual([p.signedOut, p.signIns, p.prompts, p.perReader.toFixed(2)], [0, 34837, 0, '3.48']);
  assert.deepEqual([a.signedOut, a.signIns, a.prompts, a.perReader.toFixed(2)], [0, 3102, 13160, '1.63']);
});

test('the book unit case: one blocking reader on 3 blogs, one Chrome reader who never signed in', () => {
  const rs = [{ blocks: true, signedIn: true, sites: 3 }, { blocks: false, signedIn: false, sites: 1 }];
  const r = ['cookie', 'partitioned', 'access'].map((mode) => m.day(rs, mode));
  assert.deepEqual(r.map((d) => [d.pct, d.perReader]), [[75, 0.5], [0, 2], [0, 2]]);
});

test('the three sample readers in the demo', () => {
  const [two, four, seventeen] = m.SAMPLE.map((i) => m.READERS[i]);
  assert.deepEqual([two.blocks, two.signedIn, two.sites, four.blocks, four.signedIn, four.sites], [false, true, 3, true, true, 2]);
  assert.deepEqual(m.visit(seventeen, 'cookie'), { signedOut: 6, signIns: 0, prompts: 0 });
  assert.deepEqual(m.visit(seventeen, 'access'), { signedOut: 0, signIns: 1, prompts: 6 });
  assert.deepEqual(m.visit(two, 'partitioned'), { signedOut: 0, signIns: 3, prompts: 0 });
});
