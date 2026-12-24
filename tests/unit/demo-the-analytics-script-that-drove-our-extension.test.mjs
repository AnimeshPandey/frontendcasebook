import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/the-analytics-script-that-drove-our-extension.js');
const acted = (setup, allow) => m.SENDERS.filter((s) => m.gate(setup, s, allow).acted).map((s) => s.id);

test("the book's four setups for 10,000 users: 1,966, 833, 465 and 0 triggered, 12 confirmations a year", () => {
  assert.deepEqual(m.SETUPS.map((s) => m.messages(m.model(), s)), [
    { hit: 1966, prompts: 0 }, { hit: 833, prompts: 0 }, { hit: 465, prompts: 0 }, { hit: 0, prompts: 12 },
  ]);
});

test("event.source drops only the frame; externally_connectable leaves only the app's own scripts", () => {
  assert.deepEqual(acted(m.SETUPS[0]), ['page', 'frame', 'script', 'own']);
  assert.deepEqual(acted(m.SETUPS[1]), ['page', 'script', 'own']);
  assert.deepEqual(acted(m.BROKEN), ['own']);
  assert.deepEqual(acted(m.FIXED), []);
});

test('every sender the model counts gets through the checks of that setup', () => {
  for (const s of m.SETUPS) for (const id of s.counts) assert.ok(acted(s).includes(id), `${s.id} ${id}`);
});

test("under the confirm, the app's own script passes every page-side check and acts only if the user allows", () => {
  const { checks, acted: done } = m.gate(m.FIXED, m.SENDERS[3]);
  assert.deepEqual(checks.map((c) => c.pass), [true, true, true, false]);
  assert.equal(done, false);
  assert.equal(m.gate(m.FIXED, m.SENDERS[3], true).acted, true);
  assert.equal(m.listed('https://app.example.com.evil.example/'), false);
});
