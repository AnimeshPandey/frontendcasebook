import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/stories-checks.mjs';
import { run, summary } from '../../src/assets/js/studies/stories-sim.mjs';

const at = (...actions) => summary(run(actions));
const why = (...actions) => run(actions).lost.map((l) => l.why);

test('each fix saves the story its break loses', () => {
  for (const [fix, actions, reason] of [
    ['hold', ['hold', 'wait', 'wait'], 'held'],
    ['hidden', ['wait', 'away'], 'away'],
    ['wait', ['weak', 'wait', 'wait', 'wait'], 'blank'],
    ['button', ['hands', 'pause', 'wait', 'wait'], 'busy'],
  ]) {
    assert.equal(why(...actions)[0], reason);
    assert.equal(at(`${fix}:on`, ...actions).lost, 0, fix);
  }
});

test('letting go does not restart a paused story', () => {
  assert.deepEqual(at('button:on', 'hold:on', 'pause', 'hold', 'hold', 'wait', 'wait'), { story: 'Cat food', lost: 0 });
});

test('starting again keeps the fixes', () => {
  assert.equal(run(['hold:on', 'wait', 'restart']).hold, true);
  assert.equal(run(['hold:on', 'wait', 'reset']).hold, false);
});

test('the broken code fails every check and the fixed code passes every one', async () => {
  const read = (kind) => load(fs.readFileSync(new URL(`../../src/_includes/study-code/stories-${kind}.js`, import.meta.url), 'utf8'));
  for (const c of checks) {
    assert.equal(await c.passes(read('broken')), false, `broken passes: ${c.name}`);
    assert.equal(await c.passes(read('fixed')), true, `fixed fails: ${c.name}`);
  }
});

test('near misses are caught', async () => {
  const fixed = fs.readFileSync(new URL('../../src/_includes/study-code/stories-fixed.js', import.meta.url), 'utf8');
  const edit = (from, to) => {
    assert.ok(fixed.includes(from), from);
    return load(fixed.replace(from, to));
  };
  const wrongs = {
    'one flag': edit('stops.delete(why)', 'stops.clear()'),
    'ignores the picture': edit('let loaded = false;', 'let loaded = true;'),
    'no cap': edit('Math.min(1, ', 'Math.max(0, '),
    'forgets time on resume': edit('done += now - since;', 'done = 0;'),
    'Play does nothing': edit('stops.delete(why)', "why !== 'button' && stops.delete(why)"),
    'first reason only': edit('stops.add(why)', 'stops.size || stops.add(why)'),
    'last reason only': edit('stops.add(why)', '(stops.clear(), stops.add(why))'),
    'length ignored': edit('/ length)', '/ 5000)'),
  };
  const count = (from) => load(fixed.replace('const stops = new Set();', `let n = 0;\n  const stops = { get size() { return n; }, add: () => n++, delete: () => { ${from} } };`));
  wrongs.counter = count('n--;');
  wrongs['counter that stops at zero'] = count('n = Math.max(0, n - 1);');
  for (const [name, create] of Object.entries(wrongs)) {
    const passed = [];
    for (const c of checks) passed.push(await c.passes(create));
    assert.ok(passed.includes(false), `passes everything: ${name}`);
  }
});

test('a correct answer that rounds differently passes', async () => {
  const fixed = fs.readFileSync(new URL('../../src/_includes/study-code/stories-fixed.js', import.meta.url), 'utf8');
  const other = load(fixed.replace('Math.min(1, (done + (since === null ? 0 : now - since)) / length)', 'Math.min(1, 1 - (length - done - (since === null ? 0 : now - since)) / length)'));
  for (const c of checks) assert.equal(await c.passes(other), true, c.name);
});

test('the reason given is the one that happened', () => {
  assert.deepEqual(why('wait:on', 'weak', 'away', 'wait'), ['away', 'away', 'away', 'away']);
  assert.equal(run(['button:on', 'pause', 'hands', 'hands']).paused, true);
  assert.equal(run(['button:on', 'pause', 'button:off']).paused, false);
});

test('each predict card shows what the simulation does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).stories;
  assert.ok(cards.length >= 5);
  for (const card of cards) assert.deepEqual(summary(run(card.do)), card.shows, card.ask);
});
