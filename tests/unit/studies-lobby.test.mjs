import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, inMatch } from '../../src/assets/js/studies/lobby-sim.mjs';
import { load, checks } from '../../src/assets/js/studies/lobby-checks.mjs';

const read = (kind) => fs.readFileSync(`src/_includes/study-code/lobby-${kind}.js`, 'utf8');
const failing = async (code) => {
  const create = load(code);
  const names = [];
  for (const c of checks) if (!(await c.passes(create))) names.push(c.name);
  return names;
};
const ON = ['accept:on', 'requeue:on', 'deadline:on', 'hold:on'];

test('without asking, a match starts short a player', () => {
  assert.equal(inMatch(run(['away', 'find'])), 3);
  const asked = run(['accept:on', 'away', 'find', 'answer']);
  assert.deepEqual([asked.phase, inMatch(asked)], ['menu', 0]);
});

test('those who said yes keep their turn only when put back', () => {
  assert.equal(run(['accept:on', 'requeue:on', 'away', 'find', 'answer']).phase, 'queue');
});

test('a slow phone is told it was too late unless it counts to the deadline', () => {
  const slow = run(['accept:on', 'requeue:on', 'lag', 'find']);
  assert.deepEqual([slow.screen, slow.server], [10, 6]);
  assert.equal(run(['accept:on', 'requeue:on', 'lag', 'find', 'answer']).who.Tomas, 'Tapped at 3 s, too late');
  const fair = run(['accept:on', 'requeue:on', 'deadline:on', 'lag', 'find']);
  assert.deepEqual([fair.screen, fair.server], [6, 6]);
});

test('a dropped seat is lost unless held, and every fix together fills the match', () => {
  assert.equal(inMatch(run(['accept:on', 'drop', 'find', 'answer'])), 3);
  assert.equal(inMatch(run([...ON, 'lag', 'drop', 'find', 'answer'])), 4);
});

test('buttons out of order leave nothing strange behind', () => {
  assert.equal(run(['answer']).log.length, 0);
  assert.equal(run(['accept:on', 'find', 'find']).log.length, 1);
  assert.equal(run(['away', 'away']).log.length, 1);
});

test('the shipped code passes no check and the fix passes all six', async () => {
  assert.equal((await failing(read('broken'))).length, 6);
  assert.deepEqual(await failing(read('fixed')), []);
});

test('each shortcut fails a check', async () => {
  const edit = (from, to, code = read('fixed')) => {
    assert.ok(code.includes(from), from);
    return code.replace(from, to);
  };
  const shortcuts = {
    'counts taps, not players': edit('new Set();\n  const dropped', '[];\n  const dropped').replace('accepted.add(id)', 'accepted.push(id)').replace('accepted.size', 'accepted.length').replace('accepted.has(id)', 'accepted.includes(id)'),
    'counts a stranger': edit(' || !env.players.includes(id)) return;', ') return;'),
    'starts again on another tap': edit("state = 'started';\n      env.start", 'env.start'),
    'puts everyone back on time out': edit('cancel((id) => accepted.has(id))', 'cancel(() => true)'),
    'puts only the accepted back on a decline': edit('cancel((other) => other !== id)', 'cancel((other) => accepted.has(other))'),
    'waits out the clock after a decline': edit("if (state === 'open' && env.now() <= endsAt && env.players.includes(id)) cancel((other) => other !== id);", ''),
    'trusts its own timer for lateness': edit(' || env.now() > endsAt', ''),
    'gives a returning player a fresh ten seconds': edit("if (state === 'open') offer(id);", "if (state === 'open') env.send(id, { type: 'found', endsAt: env.now() + 10000 });"),
    'says nothing to a returning player': edit("if (state === 'open') offer(id);", ''),
    'releases at once': edit('dropped.set(id, {});\n      if', 'env.release(id);\n      if'),
    'closes before the phones do': edit('}, 10000);', '}, 3500);'),
    'keeps people waiting long after': edit('}, 10000);', '}, 100000);'),
    'holds for two minutes': edit('}, 60000);', '}, 119000);'),
    'sends every offer to one player': edit('for (const id of env.players) offer(id);\n  env.later', 'for (const id of env.players) offer(env.players[2]);\n  env.later'),
    'lets a stranger call it off': edit("if (state === 'open' && env.now() <= endsAt && env.players.includes(id)) cancel", "if (state === 'open' && env.now() <= endsAt) cancel"),
    'brings back a dead offer': edit("if (state === 'off') env.send(id, { type: 'off' });", "if (state === 'off') offer(id);"),
    'takes a late decline': edit("state === 'open' && env.now() <= endsAt && env.players", "state === 'open' && env.players"),
    'tells a released player they are in': edit("if (released.has(id)) env.send(id, { type: 'released' });", "if (false) env.send(id, { type: 'released' });"),
    'gives away seats in a match that is off': edit("if (state === 'started') hold(id);", 'hold(id);'),
    'counts the minute from the first drop': edit('if (dropped.get(id) !== drop) return;', 'if (!dropped.has(id)) return;'),
    'forgets a drop before the start': edit('for (const gone of dropped.keys()) hold(gone);', ''),
  };
  for (const [name, code] of Object.entries(shortcuts)) assert.notDeepEqual(await failing(code), [], name);
});

test('each predict card says what the simulation really does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).lobby;
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const s = run(card.do);
    assert.deepEqual({ phase: s.phase, in: inMatch(s) }, card.shows, card.ask);
  }
});

test('a silent player uses up the whole countdown', () => {
  const s = run(['accept:on', 'away', 'find', 'answer']);
  assert.deepEqual([s.screen, s.server], [0, 0]);
});

test('nothing changes under an offer or a running match', () => {
  const offered = run(['accept:on', 'find', 'lag', 'deadline:on', 'accept:off']);
  assert.deepEqual([offered.lag, offered.deadline, offered.accept, offered.phase], [false, false, true, 'found']);
  const playing = run(['find', 'away', 'find']);
  assert.deepEqual([playing.away, playing.log.filter((e) => e.text === 'Four players found').length], [false, 1]);
});

test('every log line has a style', () => {
  const css = fs.readFileSync('src/assets/css/studies.css', 'utf8');
  for (const file of fs.readdirSync('src/assets/js/studies').filter((f) => f.endsWith('-sim.mjs'))) {
    const code = fs.readFileSync(`src/assets/js/studies/${file}`, 'utf8');
    for (const [, kind] of code.matchAll(/, '(ok|good|bad)'\)/g)) assert.ok(css.includes(`.lane--${kind}::before`), `${file}: ${kind}`);
  }
});
