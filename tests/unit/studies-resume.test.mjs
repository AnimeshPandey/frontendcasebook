import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, wrong, shown, FILM } from '../../src/assets/js/studies/resume-sim.mjs';
import { load, checks } from '../../src/assets/js/studies/resume-checks.mjs';

const read = (kind) => fs.readFileSync(`src/_includes/study-code/resume-${kind}.js`, 'utf8');
const failing = async (code) => {
  const create = load(code);
  const names = [];
  for (const c of checks) if (!(await c.passes(create))) names.push(c.name);
  return names;
};

test('saving only on close loses the whole sitting when the app is swiped away', () => {
  assert.equal(run(['watch', 'swipe']).held.pos, 0);
  assert.equal(run(['hidden:on', 'watch', 'swipe']).held.pos, 32);
});

test('a dead battery gives no warning, so only the saves made while playing help', () => {
  assert.equal(run(['hidden:on', 'watch', 'die']).held.pos, 0);
  assert.equal(run(['every:on', 'watch', 'die']).held.pos, 30);
});

test('with no signal the place is kept only if the phone queues it', () => {
  const rides = ['hidden:on', 'offline', 'watch', 'swipe', 'online'];
  assert.equal(run(rides).held.pos, 0);
  assert.equal(run(['queue:on', ...rides]).held.pos, 32);
});

test('a late report overwrites newer watching unless the newest wins', () => {
  const late = ['hidden:on', 'queue:on', 'watch', 'swipe', 'offline', 'watch', 'swipe', 'tv', 'online'];
  assert.ok(wrong(run(late)));
  assert.ok(!wrong(run(['newest:on', ...late])));
});

test('a device clock a day ahead beats newer watching unless ages are sent', () => {
  const day = ['newest:on', 'hidden:on', 'clock', 'watch', 'swipe', 'tv'];
  assert.ok(wrong(run(day)));
  assert.ok(!wrong(run(['age:on', ...day])));
});

test('the shipped code passes two checks and the fix passes all six', async () => {
  assert.equal((await failing(read('broken'))).length, 4);
  assert.deepEqual(await failing(read('fixed')), []);
});

test('each shortcut fails a check', async () => {
  const edit = (from, to) => {
    const code = read('fixed');
    assert.ok(code.includes(from), from);
    return code.replace(from, to);
  };
  const shortcuts = {
    'sends every tick': edit('>= 10000', '>= 0'),
    'sends once a minute or less': edit('>= 10000', '>= 120000'),
    'saves only when hidden': edit('if (env.clock() - sentAt >= 10000) await flush();', ''),
    'ignores hiding': edit('onHidden: flush,', 'async onHidden() {},'),
    'keeps unsent places in memory': edit('function createResume(env) {', 'function createResume(env) {\n  let kept = null;\n  env = { ...env, store: { get: () => kept, set: (v) => { kept = v; } } };'),
    'forgets a failed send': edit('try {', 'const gone = env.store.set(null);\n    try {'),
    'last to arrive wins': edit('held && held.watchedAt > watchedAt ? held :', ''),
    'trusts the device clock': edit('age: env.clock() - latest.at', 'age: 0, at: latest.at'),
    'never sends a kept place when reopened': edit('  flush();\n  return {', '  return {'),
    'drops any report over an hour old': edit('return held && held.watchedAt > watchedAt ? held :', 'return report.age > 3600000 ? held :'),
    'clears whatever is stored after a send': edit('if (env.store.get()?.at === latest.at) env.store.set(null);', 'env.store.set(null);'),
    'saves only further on': edit('if (env.clock() - sentAt >= 10000) await flush();', 'if (!(pos - this.sentPos < 10)) { this.sentPos = pos; await flush(); }'),
    'furthest wins': edit('held && held.watchedAt > watchedAt ? held :', 'held && held.pos > report.pos ? held :'),
  };
  for (const [name, code] of Object.entries(shortcuts)) assert.notDeepEqual(await failing(code), [], name);
});

test('each predict card says what the simulation really does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).resume;
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const { held, truth } = run(card.do);
    assert.deepEqual({ held: held.pos, truth }, card.shows, card.ask);
  }
});

test('turning to the TV leaves the phone app, and nothing plays past the end', () => {
  const left = run(['hidden:on', 'watch', 'tv']);
  assert.equal(left.open, false);
  assert.equal(left.held.pos, 77);
  const long = run(['hidden:on', ...Array(8).fill('watch'), 'swipe', 'tv']);
  assert.equal(long.truth, FILM);
  assert.equal(long.held.pos, FILM);
});

test('a player that first sends after a minute, and each minute after, is not failed', async () => {
  const code = read('fixed').replace('if (env.clock() - sentAt >= 10000) await flush();', 'if (sentAt === -Infinity) sentAt = env.clock();\n      else if (env.clock() - sentAt >= 60000) await flush();');
  assert.deepEqual(await failing(code), []);
});

test('a closed phone never offers a place it cannot know', () => {
  assert.equal(shown(run(['offline', 'tv'])), 0);
  const dropped = ['hidden:on', 'watch', 'swipe', 'offline', 'watch', 'swipe'];
  assert.equal(shown(run(dropped)), 32);
  assert.equal(run([...dropped, 'watch']).phone, 64);
  assert.equal(shown(run(['queue:on', ...dropped])), 64);
});
