import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { OTTILIE, misfiled, mulberry32, quarter, report, users } = await import('../../src/assets/js/demos/remembered-for-the-wrong-client.js');
const row = (s, moved) => {
  const r = quarter(s, moved);
  return [r.leaked.toFixed(1), r.rival.toFixed(1), r.missingPreference.toFixed(1), r.counts.leaked, r.counts.rival, r.counts.missingPreference];
};

test('seeds 116 and 1161 reproduce the book: 211.3, 0.0 and 10.9 facts from another project', () => {
  assert.deepEqual(row('user'), ['211.3', '8.2', '0.0', 16903, 654, 0]);
  assert.deepEqual(row('project'), ['0.0', '0.0', '381.9', 0, 0, 30555]);
  assert.deepEqual(row('split'), ['10.9', '0.4', '18.1', 876, 33, 1445]);
  assert.equal(quarter('user').counts.sessions, 80000);
});

test('Ottilie: three clients, A and B rivals; 12 facts from another project, 6 from the rival', () => {
  const o = users(mulberry32(116), 2000)[OTTILIE];
  assert.deepEqual([o.projects, o.rivals, [0, 1, 2].map((p) => o.sessions.filter((s) => s === p).length)], [3, [0, 1], [16, 14, 10]]);
  const u = quarter('user').seen;
  assert.deepEqual([u.leaked.length, u.leaked.filter((x) => x.rival).length, u.missing.length], [12, 6, 0]);
  assert.deepEqual(u.leaked.slice(2, 3).map((x) => [x.conversation, x.project, x.from]), [[13, 1, 0]]);
  assert.equal(quarter('project').seen.missing.length, 12);
});

test('the split leaves one: memory 39, a client A fact filed as a preference, in conversation 32', () => {
  const s = quarter('split').seen;
  assert.deepEqual(s.leaked, [{ conversation: 32, project: 1, from: 0, memory: 39, rival: true, misfiled: true }]);
  assert.equal(s.missing.length, 0);
  assert.equal(misfiled(), 39);
});

test('filing memory 39 under client A takes Ottilie to 0, and the firm to 875 and 32', () => {
  assert.deepEqual(row('split', true), ['10.9', '0.4', '18.1', 875, 32, 1445]);
  assert.equal(quarter('split', true).seen.leaked.length, 0);
  assert.match(report(false).out, /12 facts from another client's project came up in Ottilie's 40 conversations, 6 from/);
  assert.match(report(true, true).out, /No fact from another client's project/);
});
