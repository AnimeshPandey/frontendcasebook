import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checks, load } from '../../src/assets/js/studies/video-checks.mjs';
import { LADDER, run, playing } from '../../src/assets/js/studies/video-sim.mjs';

const code = (name) => fs.readFileSync(new URL(`../../src/_includes/study-code/video-${name}.js`, import.meta.url), 'utf8');
const failing = async (src) => {
  const bad = [];
  for (const c of checks) if (!(await c.passes(load(src)))) bad.push(c.name);
  return bad;
};
const pickerThat = (body) => `function pickQuality(ladder, speeds, buffer) { ${body} }`;

test('the fixed picker passes every check', async () => {
  assert.deepEqual(await failing(code('fixed')), []);
});

test('the broken picker only passes on a good network', async () => {
  assert.deepEqual(await failing(code('broken')), checks.map((c) => c.name).filter((n) => n !== 'Reaches the sharpest size on a good network'));
});

test('shortcuts do not pass', async () => {
  const trusting = 'if (!speeds.length) return 1; if (buffer < 3) return 0; const speed = speeds[speeds.length - 1]; let best = 0; ladder.forEach((r, i) => { if (r <= speed * 0.8) best = i; }); return best;';
  for (const body of ['return 0;', 'return 1;', 'return ladder.length - 1;', trusting]) {
    assert.ok((await failing(code('fixed').replace(/[\s\S]*/, pickerThat(body)))).length, body);
  }
});

test('every predict card answer is what the simulation does', () => {
  const cards = JSON.parse(fs.readFileSync(new URL('../../src/_data/studyCards.json', import.meta.url), 'utf8')).video;
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const s = run(card.do);
    assert.deepEqual({ size: LADDER[playing(s)].label, frozen: s.stalled }, card.shows, card.ask);
  }
});
