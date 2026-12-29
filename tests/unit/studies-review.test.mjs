import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { contrast, render, score } from '../../src/assets/js/studies/review-scene.mjs';

const { files, sources } = JSON.parse(fs.readFileSync(new URL('../../src/_data/reviewCard.json', import.meta.url)));
const lines = files.flatMap((f) => f.lines);

test('the greys named on the review page have the ratios it says', () => {
  assert.equal(contrast([148, 148, 148], [255, 255, 255]).toFixed(1), '3.0');
  assert.ok(contrast([89, 89, 89], [255, 255, 255]) >= 4.5);
});

test('a review is scored by lines that block, and either end of one fault counts', () => {
  assert.deepEqual(score(files, new Set(['hint', 'close', 'off'])), { caught: 2, real: 4, extra: 1 });
  assert.deepEqual(score(files, new Set(['seats', 'email', 'close', 'grey', 'hint'])), { caught: 4, real: 4, extra: 0 });
});

test('the fixed card changes only the lines that block', () => {
  const [sent, fixed] = [render(files, false), render(files, true)];
  assert.notEqual(sent.html, fixed.html);
  assert.deepEqual(lines.filter((l) => l.fix).map((l) => l.id), lines.filter((l) => l.verdict === 'block').map((l) => l.id));
});

test('every noted source exists', () => {
  for (const l of lines) for (const key of [l.source, l.more]) if (key) assert.ok(sources[key], l.id);
});
