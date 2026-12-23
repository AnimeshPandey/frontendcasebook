import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { SHELLS, PAYLOADS, FRAMES, GOALS, exposure, run, resolveIn, DOWNLOADS, headline } = await import('../../src/assets/js/demos/one-chat-message-twelve-ipc-handlers.js');

test('200 payloads, seed 104: 48, 40, 36, 34 and 42 per goal', () => {
  assert.equal(PAYLOADS.length, 200);
  assert.deepEqual(Object.keys(GOALS).map((g) => PAYLOADS.filter((p) => p === g).length), [48, 40, 36, 34, 42]);
});

test("the book's table: 12 and 6, 8 and 3 handlers; 200, 200, 126 and 0 goals", () => {
  assert.deepEqual([exposure(SHELLS[1]).callable.length, exposure(SHELLS[1]).dangerous.length], [12, 6]);
  assert.deepEqual([exposure(SHELLS[2]).callable.length, exposure(SHELLS[2]).dangerous.length], [8, 3]);
  for (const s of SHELLS) assert.equal(run(s).reached, PAYLOADS.filter((g) => exposure(s).goals.includes(g)).length);
  assert.deepEqual(SHELLS.map((s) => run(s).reached), [200, 200, 126, 0]);
});

test("in the app's page: the preload stops 74, the argument checks 126, and the app's 8 calls work", () => {
  assert.deepEqual(run(SHELLS[3]).by, { preload: 74, sender: 0, check: 126 });
  assert.equal(run(SHELLS[3]).answered, 8);
  assert.equal(run(SHELLS[1]).answered, 8);
  assert.match(headline('broken', 'app').text, /^200 of 200 payloads/);
});

test('on a page the window was sent to: the sender check stops 126 and all 8 copied calls', () => {
  const away = FRAMES.away.origin;
  assert.deepEqual(run(SHELLS[3], away).by, { preload: 74, sender: 126, check: 0 });
  assert.deepEqual([run(SHELLS[3], away).answered, run(SHELLS[1], away).answered, run(SHELLS[1], away).reached], [0, 8, 200]);
});

test('file names resolve against Downloads', () => {
  assert.equal(resolveIn(DOWNLOADS, '../.bashrc'), '/Users/joon/.bashrc');
  assert.equal(resolveIn(DOWNLOADS, '/Users/joon/.bashrc'), '/Users/joon/.bashrc');
  assert.equal(resolveIn(DOWNLOADS, 'Q3 plan.pdf'), `${DOWNLOADS}/Q3 plan.pdf`);
});
