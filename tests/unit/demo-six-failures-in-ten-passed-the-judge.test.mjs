import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { JUDGE, PASS_ALL, grade, expectedKappa, report } = await import('../../src/assets/js/demos/six-failures-in-ten-passed-the-judge.js');
const row = (j) => {
  const r = grade(j);
  return [(r.agreement * 100).toFixed(1), r.kappa.toFixed(2), r.missedPer100.toFixed(1)];
};

test("the port reproduces the book's judge table", () => {
  assert.deepEqual(JUDGE.map(row), [['84.8', '0.37', '60.0'], ['88.8', '0.58', '35.0'], ['92.8', '0.74', '17.5'], ['95.1', '0.82', '11.3']]);
});

test('people pass 840 of 1,000; passing everything agrees on 840 with a kappa of 0', () => {
  const r = grade(PASS_ALL);
  assert.deepEqual([r.peoplePassed, r.agree, r.kappa], [840, 840, 0]);
});

test('the generic judge: 848 agree, 96 of 160 failures passed, chance agreement 0.758', () => {
  const r = grade(JUDGE[0]);
  assert.deepEqual([r.agree, r.judgePassed, r.missed, r.chance.toFixed(3)], [848, 880, 96, '0.758']);
  assert.match(report(false).out, /848 of 1,000 answers \(84\.8%\), and passed 96 of the 160/);
});

test('criteria, examples and one criterion per call: 951 agree, 18 of 160 passed, 142 caught, 809 of 840 kept', () => {
  const r = grade(JUDGE[3]);
  assert.deepEqual([r.agree, r.missed, 160 - r.missed, r.judgePassed - r.missed], [951, 18, 142, 809]);
  assert.match(report(true).out, /951 of 1,000 answers \(95\.1%\), and passed 18 of the 160/);
});

test('the same judge has a kappa of 0.83 when 15 in 100 fail and 0.70 when 5 in 100 fail', () => {
  assert.equal(expectedKappa(0.15, JUDGE[3]).toFixed(2), '0.83');
  assert.equal(expectedKappa(0.05, JUDGE[3]).toFixed(2), '0.70');
});
