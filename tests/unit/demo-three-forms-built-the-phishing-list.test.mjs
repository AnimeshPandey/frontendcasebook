import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/three-forms-built-the-phishing-list.js');

test('the book model: 20,002 by message, 19,218 with 3,305 wrong by timing, 20,002 by sign-up, 0 when every form answers the same', () => {
  assert.deepEqual(['message', 'timing', 'signup', 'none'].map((x) => m.enumerate(m.EMAILS, x)), [
    { found: 20002, wrong: 0 },
    { found: 19218, wrong: 3305 },
    { found: 20002, wrong: 0 },
    { found: 0, wrong: 0 },
  ]);
});

test('sign-in averages 200 ms for customers and 120 ms for others, and 200 ms for both when it hashes every time', () => {
  assert.deepEqual(m.signInMs(m.EMAILS, false), { customer: 200, other: 120 });
  assert.deepEqual(m.signInMs(m.EMAILS, true), { customer: 200, other: 200 });
});

test('broken: two forms show different words, and the list holds 20,002 customers from the reset form', () => {
  const b = m.runScript(false);
  assert.deepEqual(b.rows.map((r) => [r.found, r.wrong]), [[20002, 0], [19218, 3305], [20002, 0]]);
  assert.equal(b.rows.filter((r) => r.says[0] !== r.says[1]).length, 2);
  assert.deepEqual([b.best.name, b.best.found, b.best.wrong], ['Password reset', 20002, 0]);
});

test('fixed: the same words for both addresses on every form, and every form names 0', () => {
  const f = m.runScript(true);
  assert.ok(f.rows.every((r) => r.says[0] === r.says[1]));
  assert.deepEqual(f.rows.map((r) => [r.found, r.wrong]), [[0, 0], [0, 0], [0, 0]]);
  assert.deepEqual(f.ms, { customer: 200, other: 200 });
});
