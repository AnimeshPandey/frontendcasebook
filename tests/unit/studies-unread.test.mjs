import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, unread, missed } from '../../src/assets/js/studies/unread-sim.mjs';
import { load, checks } from '../../src/assets/js/studies/unread-checks.mjs';

const read = (kind) => fs.readFileSync(`src/_includes/study-code/unread-${kind}.js`, 'utf8');
const failing = async (code) => {
  const create = load(code);
  const names = [];
  for (const c of checks) if (!(await c.passes(create))) names.push(c.name);
  return names;
};

test('reading on one device clears the other only when the mark is shared', () => {
  assert.equal(unread(run(['arrive', 'read']), 'laptop'), 4);
  assert.equal(unread(run(['share:on', 'arrive', 'read']), 'laptop'), 0);
});

test('an old report brings messages back unless the mark only moves forward', () => {
  assert.equal(unread(run(['share:on', 'arrive', 'read', 'wake']), 'phone'), 4);
  assert.equal(unread(run(['share:on', 'forward:on', 'arrive', 'read', 'wake']), 'phone'), 0);
});

test('a second delivery doubles an added-up count', () => {
  assert.equal(unread(run(['arrive', 'redeliver']), 'phone'), 8);
  assert.equal(unread(run(['exact:on', 'arrive', 'redeliver']), 'phone'), 4);
  assert.equal(unread(run(['redeliver']), 'phone'), 0);
});

test('a hidden tab reads messages for her unless only visible ones count', () => {
  const on = ['share:on', 'forward:on', 'exact:on'];
  const lost = run([...on, 'hide', 'arrive']);
  assert.deepEqual([unread(lost, 'phone'), missed(lost)], [0, 4]);
  const kept = run([...on, 'visible:on', 'hide', 'arrive']);
  assert.deepEqual([unread(kept, 'phone'), missed(kept)], [4, 0]);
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
    'adds one per delivery': edit('new Set(env.ids)', '[...env.ids]').replace('ids.add(id)', 'ids.push(id)'),
    'drops late messages': edit('ids.add(id);', 'if (id > Math.max(...ids)) ids.add(id);'),
    'counts by distance': edit('[...ids].filter((id) => id > mark).length', 'Math.max(0, Math.max(...ids) - mark)'),
    'lets another device move it back': edit('mark = Math.max(mark, id);', 'mark = id;'),
    'lets the screen move it back': edit('!visible || id <= mark', '!visible'),
    'ignores a hidden screen': edit('!visible || ', ''),
    'sends back what it was told': edit('sent = Math.max(sent, id);', 'schedule();'),
    'reports the first message only': edit('env.later(() => {\n      due = false;\n      send();', 'const first = mark;\n    env.later(() => {\n      due = false;\n      env.send(first);'),
    'believes it before the server answers': edit('env.send(at).then(() => {\n      sent = Math.max(sent, at);\n    }, schedule);', 'sent = at;\n    env.send(at).catch(schedule);'),
    'never tries again': edit('}, schedule);', '}, () => {});'),
    'does nothing on leaving': edit('leave: send,', 'leave() {},'),
    'saves only the first time it is left': edit('leave: send,', 'leave() { if (!this.done) send(); this.done = true; },'),
  };
  for (const [name, code] of Object.entries(shortcuts)) assert.notDeepEqual(await failing(code), [], name);
});

test('each predict card says what the simulation really does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).unread;
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const s = run(card.do);
    assert.deepEqual({ phone: unread(s, 'phone'), laptop: unread(s, 'laptop'), missed: missed(s) }, card.shows, card.ask);
  }
});
