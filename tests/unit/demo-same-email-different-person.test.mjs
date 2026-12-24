import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/same-email-different-person.js');

test('the model: 100, 25, 4 and 0 takeovers of 100, with the prompts and second accounts the prose quotes', () => {
  assert.deepEqual(m.runModel(), {
    email: { takeovers: 100, prompts: 0, duplicates: 0 },
    verified: { takeovers: 25, prompts: 1389, duplicates: 139 },
    trusted: { takeovers: 4, prompts: 3277, duplicates: 329 },
    prove: { takeovers: 0, prompts: 20000, duplicates: 1990 },
  });
});

test('five sign-ins: broken takes 2 accounts and strands Fiona; fixed takes 1 and asks 2', () => {
  const b = m.runFive(false);
  const f = m.runFive(true);
  assert.deepEqual([b.takeovers, b.stranded, b.asked], [2, 1, 0]);
  assert.deepEqual([f.takeovers, f.stranded, f.asked], [1, 1, 2]);
  assert.equal(f.rows[0].d.action, 'sign in');
  assert.equal(f.rows[4].takeover, true);
});

test('linkAction: QuickID cannot link Hilde by email, even with email_verified; Postbox can', () => {
  const quick = { iss: m.QUICKID, sub: 'q-1', email: 'hilde@postbox.example', email_verified: true };
  assert.deepEqual(m.linkAction(quick, m.ACCOUNTS), { action: 'prove ownership', account: 'hilde' });
  assert.deepEqual(m.linkAction({ ...quick, iss: m.POSTBOX }, m.ACCOUNTS), { action: 'link', account: 'hilde' });
  assert.deepEqual(m.linkAction({ ...quick, email: 'nobody@postbox.example' }, m.ACCOUNTS), { action: 'create' });
  assert.deepEqual(m.linkByEmail(quick, m.ACCOUNTS), { action: 'link', account: 'hilde' });
});
