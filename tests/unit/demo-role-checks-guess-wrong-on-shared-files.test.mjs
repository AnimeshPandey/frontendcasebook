import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { PEOPLE, TUPLES, screen, everyone, listFor, byBatch, bySeparateChecks, requestMs, makeStore, check, newBatch } = await import('../../src/assets/js/demos/role-checks-guess-wrong-on-shared-files.js');
const [ana, ben, chidi, dana] = PEOPLE;

test('the role table gets 10 of 76 buttons wrong: 5 shown and refused, 5 allowed and hidden', () => {
  assert.deepEqual(everyone('broken'), { buttons: 76, refused: 5, hidden: 5, wrong: 10 });
  const b = screen(ben, 'broken');
  assert.deepEqual([b.shown, b.refused, b.hidden, b.requests], [12, 5, 2, 0]);
  assert.deepEqual(screen(ana, 'broken').rows[0].hidden, ['share', 'delete']);
  assert.deepEqual(screen(chidi, 'broken').rows.map((r) => [r.doc.id, r.hidden]), [['press', ['edit']]]);
  assert.equal(screen(dana, 'broken').refused + screen(dana, 'broken').hidden, 0);
});

test('one batched check gets all 76 right with one request per screen', () => {
  assert.deepEqual(everyone('fixed'), { buttons: 76, refused: 0, hidden: 0, wrong: 0 });
  const f = screen(ben, 'fixed');
  assert.deepEqual([f.shown, f.requests, f.ms], [9, 1, 80]);
});

test('per-button checks take 24 requests and 320 ms for Ben; the batch reads 41 tuples against 177', () => {
  const docs = listFor(ben);
  assert.equal(docs.length, 6);
  const each = bySeparateChecks(ben, docs);
  assert.deepEqual([each.requests, requestMs(each.requests), each.reads, byBatch(ben, docs).reads], [24, 320, 177, 41]);
});

test('a group cycle ends and still finds members', () => {
  const store = makeStore([...TUPLES, 'group:design#member@group:staff#member']);
  const ctx = newBatch();
  assert.equal(check(store, 'doc:pricing', 'editor', 'user:ben', ctx), true);
  assert.equal(check(store, 'doc:pricing', 'editor', 'user:chidi', ctx), false);
});
