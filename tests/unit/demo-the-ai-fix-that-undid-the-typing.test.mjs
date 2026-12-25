import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/the-ai-fix-that-undid-the-typing.js');
const row = (k) => { const b = m.bookRun(k); return [b.lost, b.wrong, b.failed, b.conflicts]; };
const run = (k, now = m.TYPED, o) => m.applyEdit(k, m.READ, now, m.MODEL, o);

test("the book's 1,000 AI edits: 2,635 edits by the person, 3,309 hunks", () => {
  assert.deepEqual([m.bookRun('merge').userEdits, m.bookRun('merge').hunks], [2635, 3309]);
  assert.deepEqual(row('replace'), [2635, 0, 0, 0]);
  assert.deepEqual(row('line'), [236, 1146, 0, 0]);
  assert.deepEqual(row('search'), [0, 0, 627, 0]);
  assert.deepEqual(row('merge'), [0, 0, 0, 351]);
});

test("Delphine's replay: replacing undoes both edits, the merge none with 1 conflict", () => {
  assert.deepEqual([run('replace').hunks, run('replace').edits, run('replace').lost.length], [3, 2, 2]);
  assert.deepEqual(run('line').wrong.flatMap((w) => w.removed), ['  for (const item of items) {', '  }']);
  assert.deepEqual([run('search').failed.length, run('search').lost.length], [1, 0]);
  assert.deepEqual([run('merge').lost.length, run('merge').conflicts], [0, 1]);
  assert.equal(run('merge', m.TYPED, { diff3: true }).lines.filter((l) => l.text.startsWith('|||||||')).length, 1);
});

test('a two-way diff shows 4 differences; an unchanged file merges to the model file', () => {
  assert.equal(m.diffHunks(m.TYPED, m.MODEL).length, 4);
  assert.deepEqual(m.merged(m.READ, m.READ, m.MODEL), { lines: m.MODEL, conflicts: 0 });
  assert.deepEqual(m.merged(['a', 'b', 'c'], ['a', 'b', 'typed', 'c'], ['A', 'b', 'c']), { lines: ['A', 'b', 'typed', 'c'], conflicts: 0 });
  assert.deepEqual(m.merged(['a', 'b', 'c', 'd', 'e'], ['a', 'X', 'e'], ['a', 'B', 'c', 'D', 'e']).conflicts, 1);
});
