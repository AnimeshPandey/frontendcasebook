import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { applyStep, checkInvariants, randomEdits, replaySession, sampleDoc, toHTML } = await import('../../src/assets/js/demos/unsaved-changes-on-an-unchanged-note.js');

const bold = (on) => ({ type: 'mark', from: 26, to: 29, mark: 'bold', on });

test('Bold off and on again: the HTML-saving app gets a new string, the model gets the saved note back', () => {
  const saved = sampleDoc();
  const naive = applyStep(applyStep(saved, bold(false), false), bold(true), false);
  assert.match(toHTML(naive), /Ship the <b>edi<\/b><b><\/b><b>tor<\/b><b><\/b> on Friday/);
  assert.match(toHTML(saved), /Ship the <b>editor<\/b> on Friday/);
  const doc = applyStep(applyStep(saved, bold(false)), bold(true));
  assert.deepEqual(doc, saved);
  assert.deepEqual(checkInvariants(doc), []);
});

test("Hana's four edits: looks the same both ways, 15 runs against the saved 7", () => {
  assert.deepEqual(
    [false, true].map((t) => { const r = replaySession(t); return [r.looksSame, r.sameAsSaved, r.runs, r.savedRuns]; }),
    [[true, false, 15, 7], [true, true, 7, 7]],
  );
});

test('1,000 random edits reproduce the book chapter: 1000 of 1000 broken, 1094 runs (752 empty) against 278', () => {
  const naive = randomEdits(false);
  assert.deepEqual(
    [naive.broken, naive.looksSame, naive.runs, naive.empty, naive.refRuns, naive.htmlDiffers, naive.chars, naive.refChars],
    [1000, 1000, 1094, 752, 278, 987, 14545, 4123],
  );
  const tidy = randomEdits(true);
  assert.deepEqual([tidy.broken, tidy.htmlDiffers, tidy.runs, tidy.empty], [0, 0, 278, 0]);
});
