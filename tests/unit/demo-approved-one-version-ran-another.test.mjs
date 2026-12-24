import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/approved-one-version-ran-another.js');
const opened = () => m.raise('c1', 'send_email', m.C1);

test("Jules's edit lands between reading and Approve: broken sends 2,140, fixed refuses", () => {
  let r = opened();
  const seen = m.latest(r);
  r = m.edit(r, m.JULES_C1, 'Jules', '18:51');
  const ran = m.serve(r, m.click(r, seen, false)).ran;
  assert.deepEqual([seen.args.recipients, ran.v, ran.args.recipients, ran.args.recipients - seen.args.recipients], [214, 2, 2140, 1926]);
  const res = m.serve(r, m.click(r, seen, true));
  assert.deepEqual([res.refused, res.now.v, res.fields], [true, 2, ['audience', 'recipients']]);
});

test('the hash ignores key order, and matches again when an edit is undone', () => {
  const { audience, recipients, subject } = m.C1;
  assert.equal(m.argsHash('send_email', { subject, recipients, audience }), m.argsHash('send_email', m.C1));
  assert.notEqual(m.argsHash('send_email', m.C1), m.argsHash('refund', m.C1));
  let r = opened();
  const seen = m.latest(r);
  r = m.edit(m.edit(r, m.JULES_C1, 'Jules', '18:51'), m.C1, 'Jules', '18:52');
  assert.deepEqual(m.serve(r, m.click(r, seen, true)).ran, m.latest(r));
});

test('the evening: 2 of 6 approvals ran unseen versions, 1,926 people and £2,204 more; 0 when checked', () => {
  const broken = m.tally(m.playEvening(false));
  const fixed = m.tally(m.playEvening(true));
  assert.deepEqual([broken.approvals, broken.editedWhileReading, broken.editedBefore], [6, 2, 1]);
  assert.deepEqual([broken.unseen, broken.extraPeople, broken.extraMoney, broken.askedAgain], [2, 1926, 2204, 0]);
  assert.deepEqual([fixed.unseen, fixed.extraPeople, fixed.extraMoney, fixed.askedAgain, fixed.declined], [0, 0, 0, 2, 1]);
});
