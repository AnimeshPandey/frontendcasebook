import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, dead } from '../../src/assets/js/studies/push-sim.mjs';
import { load, checks } from '../../src/assets/js/studies/push-checks.mjs';

const read = (kind) => fs.readFileSync(`src/_includes/study-code/push-${kind}.js`, 'utf8');
const allowed = ['aftertap:on', 'visit', 'tell', 'yes'];
const failing = async (code) => {
  const create = load(code);
  const names = [];
  for (const c of checks) if (!(await c.passes(create))) names.push(c.name);
  return names;
};

test('a prompt on arrival that is blocked cannot be asked again', () => {
  const s = run(['visit', 'no', 'tell']);
  assert.equal(s.perm, 'denied');
  assert.equal(s.asking, null);
});

test('saying why first lets a not now cost nothing', () => {
  const s = run(['aftertap:on', 'explain:on', 'visit', 'tell', 'no']);
  assert.equal(s.perm, 'default');
  assert.equal(run(['aftertap:on', 'explain:on', 'visit', 'tell', 'yes', 'yes']).perm, 'granted');
});

test('a replaced subscription loses the message until the site sends the new one', () => {
  const lost = run([...allowed, 'replace', 'restock']);
  assert.equal(lost.lost, 1);
  assert.ok(dead(lost));
  const pruned = run(['prune:on', ...allowed, 'replace', 'restock', 'restock']);
  assert.equal(pruned.server, null);
  assert.equal(pruned.sent, 1);
  assert.equal(run(['prune:on', 'sync:on', ...allowed, 'replace', 'visit', 'restock']).got, 1);
});

test('a phone that is off gets the message only if it was kept', () => {
  assert.equal(run([...allowed, 'away', 'restock', 'back']).got, 0);
  assert.equal(run(['keep:on', ...allowed, 'away', 'restock', 'back']).got, 1);
});

test('the shipped code passes one check and the fix passes all six', async () => {
  assert.equal((await failing(read('broken'))).length, 5);
  assert.deepEqual(await failing(read('fixed')), []);
});

test('each shortcut fails a check', async () => {
  const edit = (from, to) => {
    const code = read('fixed');
    assert.ok(code.includes(from), from);
    return code.replace(from, to);
  };
  const shortcuts = {
    'asks on every visit': edit("if (env.permission() === 'granted' && !(await env.optedOut())) await register();", "if ((await env.requestPermission()) === 'granted') await register();"),
    'keeps the old subscription': edit("if (env.permission() === 'granted' && !(await env.optedOut())) await register();", ''),
    'never subscribes again': edit('(await env.current()) ?? (await env.subscribe())', 'await env.current()'),
    'subscribes over the current one': edit('(await env.current()) ?? (await env.subscribe())', "{ endpoint: 'sub-1' }"),
    'calls a closed prompt blocked': edit("answer === 'denied' ? 'blocked' : 'dismissed'", "'blocked'"),
    'drops on any failure': edit('status === 404 || status === 410', 'status >= 400'),
    'forgets 404': edit('status === 404 || status === 410', 'status === 410'),
    'keeps a minute': edit('ttl: 86400', 'ttl: 60'),
    'turns messages back on after an opt out': edit(' && !(await env.optedOut())', ''),
    'subscribes on arrival and swallows the error': edit("if (env.permission() === 'granted' && !(await env.optedOut())) await register();", 'try { await register(); } catch {}'),
    'saves on the first visit only': edit("async onVisit() {", "async onVisit() {\n      if (this.done) return;\n      this.done = true;"),
    'calls a block at the prompt dismissed': edit("return answer === 'denied' ? 'blocked' : 'dismissed';", "return env.permission() === 'denied' && answer === 'default' ? 'blocked' : 'dismissed';"),
    'registers for a blocked visitor': edit("if (env.permission() === 'granted' && !(await env.optedOut())) await register();", "if (env.permission() !== 'default' && !(await env.optedOut())) await register();"),
    'drops a live one on a bad request': edit('status === 404 || status === 410', 'status >= 400 && status < 500 && status !== 429'),
    'sends milliseconds': edit('ttl: 86400', 'ttl: 86400 * 1000'),
  };
  for (const [name, code] of Object.entries(shortcuts)) assert.notDeepEqual(await failing(code), [], name);
});

test('each predict card says what the simulation really does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).push;
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const { perm, got, lost } = run(card.do);
    assert.deepEqual({ perm, got, lost }, card.shows, card.ask);
  }
});

test('a retry after a server error, and asking while blocked, are not failed', async () => {
  const code = read('fixed')
    .replace("if (answer === 'default') answer", "if (answer !== 'granted') answer")
    .replace("const { status } = await env.push(endpoint, { ttl: 86400 });", "let { status } = await env.push(endpoint, { ttl: 86400 });\n      if (status >= 500) ({ status } = await env.push(endpoint, { ttl: 86400 }));");
  assert.deepEqual(await failing(code), []);
});

test('two messages held for a phone that is off both arrive, and a phone that is off opens nothing', () => {
  assert.equal(run(['keep:on', ...allowed, 'away', 'restock', 'restock', 'back']).got, 2);
  assert.equal(run(['away', 'visit']).asking, null);
});
