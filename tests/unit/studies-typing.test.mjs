import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, line, online, typers, LIFE, GAP } from '../../src/assets/js/studies/typing-sim.mjs';
import { load, checks } from '../../src/assets/js/studies/typing-checks.mjs';

const read = (kind) => fs.readFileSync(`src/_includes/study-code/typing-${kind}.js`, 'utf8');
const failing = async (code) => {
  const create = load(code);
  const names = [];
  for (const c of checks) if (!(await c.passes(create))) names.push(c.name);
  return names;
};

test('without a lifetime, a dead phone types for ever and stays online', () => {
  const dead = run(['type', 'die', 'wait']);
  assert.equal(line(dead), 'Sam is typing…');
  assert.ok(online(dead));
  const expired = run(['expire:on', 'type', 'die', 'wait']);
  assert.equal(line(expired), '');
  assert.ok(!online(expired));
  assert.ok(GAP < LIFE);
});

test('erasing and sending leave the dots up unless something says otherwise', () => {
  assert.equal(line(run(['type', 'erase'])), 'Sam is typing…');
  assert.equal(line(run(['stop:on', 'type', 'erase'])), '');
  assert.equal(line(run(['type', 'send'])), 'Sam is typing…');
  assert.equal(line(run(['clear:on', 'type', 'send'])), '');
  assert.equal(line(run(['stop:on', 'type', 'wait'])), '');
});

test('a throttle turns thirty signals into two', () => {
  assert.equal(run(['type']).signals, 30);
  assert.equal(run(['throttle:on', 'type']).signals, 2);
});

test('a crowd is named in full unless it is capped', () => {
  assert.equal(typers(run(['type', 'crowd'])).length, 31);
  assert.ok(line(run(['crowd'])).length > 200);
  assert.equal(line(run(['cap:on', 'crowd'])), 'Several people are typing…');
});

test('the shipped code passes no check and the fix passes all six', async () => {
  assert.equal((await failing(read('broken'))).length, 6);
  assert.deepEqual(await failing(read('fixed')), []);
});

test('each shortcut fails a check', async () => {
  const edit = (from, to) => {
    const code = read('fixed');
    assert.ok(code.includes(from), from);
    return code.replace(from, to);
  };
  const shortcuts = {
    'a signal for every letter': edit('const GAP = 3000', 'const GAP = 0'),
    'one signal and never another': edit('const GAP = 3000', 'const GAP = 600000'),
    'never says stopped': edit('env.send(false);', ''),
    'waits out the gap after sending': edit("idle();\n      sentAt = -Infinity;", 'idle();'),
    'a lifetime shorter than the gap between signals': edit('const LIFE = 10000', 'const LIFE = 2000'),
    'never expires': edit('env.after(LIFE, () => drop(name))', '() => {}'),
    'a second signal does not renew': edit('if (!typing) return drop(name);\n      typers.get(name)?.();', 'if (!typing) return drop(name);\n      if (typers.has(name)) return;'),
    'one timer for everyone': edit('typers.set(name, env.after(LIFE, () => drop(name)));', 'this.last?.();\n      this.last = env.after(LIFE, () => { typers.clear(); draw(); });\n      typers.set(name, () => {});'),
    'ignores their message': edit('onMessage: drop,', 'onMessage() {},'),
    'clears everyone on a message': edit('onMessage: drop,', "onMessage() { typers.clear(); env.show(''); },"),
    'a line that blinks': (() => read('fixed').replace('const GAP = 3000', 'const GAP = 7900').replace('const LIFE = 10000', 'const LIFE = 6100'))(),
    'stopped at the smallest pause': edit('const IDLE = 5000', 'const IDLE = 300'),
    'an idle clock that never restarts': edit('idle();\n      idle = env.after(IDLE, stop);', 'if (!this.armed) { this.armed = true; idle = env.after(15000, () => { this.armed = false; stop(); }); }'),
    'one stop clears everyone': edit('if (!typing) return drop(name);', 'if (!typing) { typers.forEach((c) => c()); typers.clear(); return draw(); }'),
    'a message leaves the old clock running': edit('onMessage: drop,', 'onMessage(name) { if (typers.delete(name)) draw(); },'),
    'a crowd cut off mid name': edit("if (names.length > 2) env.show('Several people are typing…');", "if (names.length > 2) env.show(`${names.join(', ')} are typing…`.slice(0, 60));"),
    'a crowd shown as two names': edit("if (names.length > 2) env.show('Several people are typing…');", "if (names.length > 2) env.show(`${names[0]} and ${names[1]} are typing…`);"),
    'lists the whole crowd': edit('names.length > 2', 'false'),
  };
  for (const [name, code] of Object.entries(shortcuts)) assert.notDeepEqual(await failing(code), [], name);
});

test('each predict card says what the simulation really does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).typing;
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const s = run(card.do);
    assert.deepEqual({ typing: typers(s).length, signals: s.signals }, card.shows, card.ask);
  }
});

test('the shortest life the page allows, and other ways to sum up, are not failed', async () => {
  assert.deepEqual(await failing(read('fixed').replace('const LIFE = 10000', 'const LIFE = 6000')), []);
  for (const text of ['`${names[0]}, ${names[1]} and ${names.length - 2} others are typing…`', '`${names.length} are typing…`']) {
    const code = read('fixed').replace("env.show('Several people are typing…')", `env.show(${text})`);
    assert.deepEqual(await failing(code), [], text);
  }
});

test('a phone that is on stays online, and one that died does not', () => {
  assert.ok(online(run(['expire:on', 'wait'])));
  assert.ok(!online(run(['expire:on', 'type', 'die', 'wait'])));
});
