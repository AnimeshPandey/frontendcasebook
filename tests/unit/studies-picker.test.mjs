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

test('the broken picker only manages to climb back', async () => {
  assert.deepEqual(await failing(code('broken')), checks.map((c) => c.name).filter((n) => n !== 'Climbs back to the sharpest size when the network recovers'));
});

test('shortcuts do not pass', async () => {
  const trusting = 'if (!speeds.length) return 1; if (buffer < 3) return 0; const speed = speeds[speeds.length - 1]; let best = 0; ladder.forEach((r, i) => { if (r <= speed * 0.8) best = i; }); return best;';
  for (const body of ['return 0;', 'return 1;', 'return ladder.length - 1;', trusting]) {
    assert.ok((await failing(code('fixed').replace(/[\s\S]*/, pickerThat(body)))).length, body);
  }
});

const KEEP = 'if (!speeds.length) return 1; if (buffer < 3) return 0; const fit = (v) => { let b = 0; ladder.forEach((r, i) => { if (r <= v * 0.8) b = i; }); return b; }; const guard = (b) => (buffer >= 9 ? b : Math.max(0, b - 1));';

test('other sound methods pass', async () => {
  const sound = {
    'buffer only, in bands': 'if (buffer < 6) return speeds.length ? 0 : 1; return Math.min(ladder.length - 1, Math.floor((buffer - 6) / 4) + 1);',
    'buffer only, with a speed for startup': `${KEEP} if (buffer < 9) return guard(fit(Math.min(...speeds.slice(-3)))); return Math.min(ladder.length - 1, Math.floor((buffer - 6) / 4) + 1);`,
    'slowest of the last three': `${KEEP} return guard(fit(Math.min(...speeds.slice(-3))));`,
    'waits for a deep buffer before the top size': `${KEEP} const b = guard(fit(Math.min(...speeds.slice(-3)))); return b === ladder.length - 1 && buffer < 19 ? b - 1 : b;`,
  };
  for (const [name, body] of Object.entries(sound)) assert.deepEqual(await failing(pickerThat(body)), [], name);
});

test('pickers that never recover do not pass', async () => {
  const stuck = {
    'slowest reading ever': `${KEEP} return guard(fit(Math.min(...speeds)));`,
    'first reading for ever': `${KEEP} return guard(fit(speeds[0]));`,
    'last reading, capped until the buffer is deep': `${KEEP} const b = fit(speeds[speeds.length - 1]); return buffer < 15 ? Math.min(1, b) : b;`,
    'best reading ever, capped': `${KEEP} const b = fit(Math.max(...speeds)); return buffer < 15 ? Math.min(1, b) : b;`,
  };
  for (const [name, body] of Object.entries(stuck)) assert.ok((await failing(pickerThat(body))).length, name);
});

test('every predict card answer is what the simulation does', () => {
  const cards = JSON.parse(fs.readFileSync(new URL('../../src/_data/studyCards.json', import.meta.url), 'utf8')).video;
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const s = run(card.do);
    assert.deepEqual({ size: LADDER[playing(s)].label, frozen: s.stalled }, card.shows, card.ask);
  }
});
