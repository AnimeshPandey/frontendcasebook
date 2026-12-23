import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/hidden-on-the-phone-wiped-on-save.js');

const saveOnce = (mode, edits = { next: 'Call on Friday' }) => {
  const lay = m.layout(m.DEAL, m.knownAt(m.PHONE_RELEASE), mode);
  const before = Object.fromEntries(m.DEAL.map((f) => [f.id, f.value]));
  const req = m.buildSave(lay, edits, mode);
  return { lay, req, wiped: m.wipedFields(before, m.applySave(before, req), edits) };
};

test('one deal, broken: release 4 hides 3 fields, PUTs the other 5 and wipes all 3', () => {
  const { lay, req, wiped } = saveOnce('broken');
  assert.deepEqual(lay.hidden.map((f) => f.id), ['site', 'dock', 'signature']);
  assert.equal(req.method, 'PUT');
  assert.equal(Object.keys(req.body).length, 5);
  assert.deepEqual(wiped, ['site', 'dock', 'signature']);
});

test('one deal, fixed: 3 fields read-only as text, PATCH carries 1 field, nothing wiped', () => {
  const { lay, req, wiped } = saveOnce('fixed');
  assert.deepEqual(lay.shown.filter((f) => f.readOnly).map((f) => `${f.id}:${f.widget}`), ['site:text', 'dock:text', 'signature:text']);
  assert.deepEqual(req, { method: 'PATCH', body: { next: 'Call on Friday' } });
  assert.deepEqual(wiped, []);
  assert.deepEqual(saveOnce('fixed', { next: 'Send the contract' }).req.body, {});
});

test('180-day replay matches the book: 389 screens, 2610 hidden, 1367 wiped; fixed wipes none', () => {
  const [b, f] = [m.replay('broken'), m.replay('fixed')];
  assert.deepEqual([b.screens, b.mobile, b.withUnknown, b.hidden, b.wiped], [2000, 578, 389, 2610, 1367]);
  assert.deepEqual([f.hidden, f.fallback, f.wiped], [0, 2610, 0]);
});

test('a type with no fallback the client knows is hidden, never guessed', () => {
  assert.equal(m.resolve('multi-currency', ['text']), null);
  assert.deepEqual(m.resolve('rating', ['number']), { widget: 'number', readOnly: true });
});
