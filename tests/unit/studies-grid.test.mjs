import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, call, summary, COST } from '../../src/assets/js/studies/grid-sim.mjs';
import { load, checks } from '../../src/assets/js/studies/grid-checks.mjs';

const read = (kind) => fs.readFileSync(`src/_includes/study-code/grid-${kind}.js`, 'utf8');
const failing = async (code) => {
  const chooser = load(code);
  const names = [];
  for (const c of checks) if (!(await c.passes(chooser))) names.push(c.name);
  return names;
};

test('full size for everyone freezes once people join or the link drops', () => {
  assert.equal(summary(run([])).frozen, false);
  assert.equal(summary(run(['join'])).frozen, true);
  assert.equal(summary(run(['weak'])).frozen, true);
});

test('each fix is what saves the next thing that goes wrong', () => {
  assert.equal(summary(run(['tile:on', 'join'])).frozen, false);
  assert.equal(summary(run(['tile:on', 'join', 'weak'])).frozen, true);
  assert.equal(summary(run(['tile:on', 'page:on', 'join', 'weak'])).frozen, false);
  assert.equal(summary(run(['tile:on', 'page:on', 'join', 'worse'])).frozen, true);
  const spare = summary(run(['tile:on', 'page:on', 'sound:on', 'join', 'worse']));
  assert.deepEqual([spare.frozen, spare.videos], [false, 3]);
});

test('the person talking gets the sharper picture', () => {
  const { people } = call(run(['tile:on', 'page:on', 'speaker:on', 'sound:on', 'join', 'weak']));
  assert.deepEqual([people[0].layer, people[1].layer], ['mid', 'low']);
});

test('the demo never picks a different answer from the exercise solution', () => {
  const choose = load(read('fixed'));
  for (const bits of Array.from({ length: 64 }, (_, i) => i)) {
    const on = (n, action) => ((bits >> n) & 1 ? [action] : []);
    const s = run(['sound:on', ...on(0, 'tile:on'), ...on(1, 'page:on'), ...on(2, 'speaker:on'), ...on(3, 'join'), ...on(4, 'weak'), ...on(5, 'worse')]);
    const { people, link } = call(s);
    const wanted = call({ ...s, sound: false }).people.map((p) => ({ id: p.name, speaking: p.speaking, visible: p.visible, tile: p.layer }));
    const got = choose({ link, cost: COST, people: wanted });
    assert.deepEqual(people.map((p) => p.layer), wanted.map((p) => got[p.id]), `combination ${bits}`);
  }
});

test('the starting code fails and the fix passes', async () => {
  assert.ok((await failing(read('broken'))).length >= 5);
  assert.deepEqual(await failing(read('fixed')), []);
});

test('each shortcut fails a check', async () => {
  const fixed = read('fixed');
  const edit = (from, to) => {
    assert.ok(fixed.includes(from), from);
    return fixed.replace(from, to);
  };
  const shortcuts = {
    'sends nothing': edit('seen.forEach(raise);', 'return chosen;'),
    'stops at one picture each': edit('raise(person);\n    raise(person);', ''),
    'forgets the voices': edit('link - cost.voice', 'link'),
    'sends to hidden tiles': edit('people.filter((person) => person.visible)', 'people'),
    'ignores the tile size': edit('layers.indexOf(next) > layers.indexOf(person.tile)', 'false'),
    'does not put the speaker first': edit('.sort((a, b) => b.speaking - a.speaking)', ''),
    'sharpens before everyone has a picture': edit('seen.forEach(raise);\n', ''),
    'one step for the speaker': edit('raise(person);\n    raise(person);', 'raise(person);'),
  };
  for (const [name, code] of Object.entries(shortcuts)) assert.ok((await failing(code)).length, name);
});

test('each predict card says what the simulation really does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).grid;
  assert.ok(cards.length >= 5);
  for (const card of cards) assert.deepEqual(summary(run(card.do)), card.shows, card.ask);
});
