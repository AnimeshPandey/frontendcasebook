import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checks, load } from '../../src/assets/js/studies/outbox-checks.mjs';
import { run, ticks } from '../../src/assets/js/studies/message-ticks-sim.mjs';

const code = (name) => fs.readFileSync(new URL(`../../src/_includes/study-code/outbox-${name}.js`, import.meta.url), 'utf8');
const failing = async (name) => {
  const bad = [];
  for (const c of checks) if (!(await c.passes(load(code(name))))) bad.push(c.name);
  return bad;
};

test('the fixed outbox passes every check', async () => {
  assert.deepEqual(await failing('fixed'), []);
});

test('the broken outbox fails every check', async () => {
  assert.equal((await failing('broken')).length, checks.length);
});

test('every predict card answer is what the simulation does', () => {
  const cards = JSON.parse(fs.readFileSync(new URL('../../src/_data/studyCards.json', import.meta.url), 'utf8'))['message-ticks'];
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const s = run(card.do);
    assert.deepEqual({ mine: s.outbox.map(ticks), friend: s.friend.map((m) => m.text) }, card.shows, card.ask);
  }
});
