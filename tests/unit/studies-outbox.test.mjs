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

// Plausible wrong fixes, each one edit away from the right one.
const edit = (...swaps) => swaps.reduce((src, [from, to]) => {
  assert.ok(src.includes(from), `the fixed code no longer has: ${from}`);
  return src.replace(from, to);
}, code('fixed'));
const STOP = 'return; // nothing may overtake it';
const wrong = {
  'carries on past a failed send': edit([STOP, 'continue;']),
  'uses the text as the id': edit(['id: newId()', 'id: text']),
  'says sent one tick later': edit(
    ['    for (const message of messages) {', '    await null;\n    for (const message of messages) {'],
    ['      try {\n', "      message.status = 'sent';\n      try {\n"],
    [STOP, "message.status = 'clock'; return;"],
  ),
};

for (const [what, src] of Object.entries(wrong)) {
  test(`an outbox that ${what} does not pass`, async () => {
    const results = await Promise.all(checks.map((c) => c.passes(load(src))));
    assert.ok(results.includes(false), 'every check passed');
  });
}

test('a check that never finishes fails alone', { timeout: 8000 }, async () => {
  const stuck = edit([STOP, 'await new Promise(() => {});']);
  const results = [];
  for (const c of checks) results.push(await c.passes(load(stuck)));
  assert.equal(results[0], true);
  assert.ok(results.includes(false));
});
