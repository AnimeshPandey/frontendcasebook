import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

test('every exercise page has a design round with a guide to go on to', () => {
  const rounds = JSON.parse(read('src/_data/studyRounds.json'));
  const builds = fs.readdirSync(new URL('../../src/studies', import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory());
  for (const { name } of builds) {
    const key = read(`src/studies/${name}/build.njk`).match(/^cards: (.+)$/m)[1];
    const round = rounds[key];
    assert.ok(round, `${name}: no round for ${key}`);
    assert.ok(round.questions.length >= 4, name);
    for (const q of round.questions) assert.ok(q.ask && q.answer, `${name}: ${q.ask}`);
    assert.match(round.guide.href, /^\/guides\/.+\/$/, name);
  }
});
