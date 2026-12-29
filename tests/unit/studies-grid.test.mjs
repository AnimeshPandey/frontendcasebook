import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, call, summary, label, COST } from '../../src/assets/js/studies/grid-sim.mjs';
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

const greedy = (body) => `function chooseLayers({ link, cost, people }) {
  const L = ['off', 'low', 'mid', 'high'];
  const price = (l) => (l === 'off' ? 0 : cost[l]);
  const got = Object.fromEntries(people.map((p) => [p.id, 'off']));
  let left = link - cost.voice;
  const raise = (p) => {
    const n = L[L.indexOf(got[p.id]) + 1];
    if (!n || L.indexOf(n) > L.indexOf(p.tile)) return;
    const x = price(n) - price(got[p.id]);
    if (x <= left) { left -= x; got[p.id] = n; }
  };
  const talk = people.filter((p) => p.visible).sort((a, b) => b.speaking - a.speaking);
  ${body}
  return got;
}`;

test('wrong solutions that only suit the old examples fail', async () => {
  const wrong = {
    'ranks by tile, not by who is talking': greedy("const s = people.filter((p) => p.visible).sort((x, y) => L.indexOf(y.tile) - L.indexOf(x.tile)); s.forEach(raise); for (const p of s) { raise(p); raise(p); }"),
    'never sharpens the listeners on a tight link': greedy("if (talk.reduce((s, p) => s + price(p.tile), cost.voice) <= link) { for (const p of talk) got[p.id] = p.tile; return got; } talk.forEach(raise); for (const p of talk.filter((p) => p.speaking)) { raise(p); raise(p); }"),
    'spends on hidden tiles and then blanks them': greedy("const all = [...people].sort((x, y) => y.speaking - x.speaking); all.forEach(raise); for (const p of all) { raise(p); raise(p); } for (const p of all) if (!p.visible) got[p.id] = 'off';"),
    'has the prices written in': read('fixed').replace('function chooseLayers({ link, cost, people }) {', 'function chooseLayers({ link, people }) {\n  const cost = { low: 150, mid: 500, high: 1500, voice: 40 };'),
  };
  for (const [name, code] of Object.entries(wrong)) assert.ok((await failing(code)).length, name);
});

test('a first step that only drops hidden tiles passes that check', async () => {
  const names = await failing("function chooseLayers({ people }) { return Object.fromEntries(people.map((p) => [p.id, p.visible ? 'high' : 'off'])); }");
  assert.ok(!names.includes('Nobody off screen is sent'));
});

test('the log and labels say only what Hana can know', () => {
  const paused = call(run(['tile:on', 'page:on', 'sound:on', 'join', 'worse'])).people[3];
  assert.equal(label(paused, false), 'Video paused');
  const kitchen = run(['worse', 'weak']);
  assert.deepEqual([kitchen.weak, kitchen.log.some((e) => e.text.includes('got weak'))], [false, false]);
  assert.ok(!run(['join', 'tile:on', 'tile:off']).log.some((e) => e.text.includes('is sent')));
});
