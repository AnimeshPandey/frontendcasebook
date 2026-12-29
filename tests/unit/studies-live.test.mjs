import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/live-checks.mjs';
import { run, summary, answered, minutesBehind, stamp } from '../../src/assets/js/studies/live-sim.mjs';

const wrong = (...actions) => summary(run(actions)).wrong;

test('each fix stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['mine', ['ask', 'flood'], 'mine'],
    ['hold', ['read', 'flood'], 'place'],
    ['cap', ['flood', 'flood'], 'freeze'],
    ['live', ['away'], 'stale'],
  ]) {
    assert.deepEqual(wrong(...actions), [failure]);
    assert.deepEqual(wrong(`${fix}:on`, ...actions), [], fix);
  }
});

test('the fixed beats of the story leave nothing wrong', () => {
  assert.deepEqual(wrong('mine:on', 'hold:on', 'ask', 'flood', 'read', 'flood'), []);
  assert.deepEqual(wrong('mine:on', 'hold:on', 'cap:on', 'live:on', 'away'), []);
});

test('jumping back shows the newest and empties the count', () => {
  const s = run(['hold:on', 'read', 'flood', 'latest']);
  assert.deepEqual([summary(s).waiting, s.top], [0, s.total - 5]);
});

test('the teacher answers only once enough messages have passed', () => {
  assert.equal(answered(run(['ask'])), false);
  assert.equal(answered(run(['ask', 'flood'])), true);
});

test('starting again keeps the fixes', () => {
  assert.equal(run(['cap:on', 'flood', 'restart']).cap, true);
  assert.equal(run(['cap:on', 'flood', 'reset']).cap, false);
});

test('each predict card shows what the simulation does', () => {
  const cards = JSON.parse(fs.readFileSync(new URL('../../src/_data/studyCards.json', import.meta.url), 'utf8')).live;
  assert.ok(cards.length >= 5);
  for (const card of cards) assert.deepEqual(summary(run(card.do)), card.shows, card.ask);
});

const code = (kind) => fs.readFileSync(new URL(`../../src/_includes/study-code/live-${kind}.js`, import.meta.url), 'utf8');

test('the broken code fails every check and the fixed code passes every one', async () => {
  for (const c of checks) {
    assert.equal(await c.passes(load(code('broken'))), false, `broken passes: ${c.name}`);
    assert.equal(await c.passes(load(code('fixed'))), true, `fixed fails: ${c.name}`);
  }
});

test('near misses are caught', async () => {
  const fixed = code('fixed');
  const edit = (from, to) => {
    assert.ok(fixed.includes(from), from);
    return load(fixed.replace(from, to));
  };
  const wrongs = {
    'no limit while following': edit('rows = newest(rows.concat(ids));', 'rows = rows.concat(ids);'),
    'unbounded waiting list shown at once': edit('rows = newest(rows.concat(waiting));', 'rows = rows.concat(waiting);'),
    'oldest kept instead of newest': edit('list.slice(-limit)', 'list.slice(0, limit)'),
    'count capped with the list': edit('unseen += ids.length;', 'unseen = waiting.length;'),
    'count never cleared': edit('      unseen = 0;\n', ''),
    'rows move while reading': edit('if (!reading) rows', 'if (true) rows'),
    'own messages dropped with the old ones': edit('view: () => ({ rows: [...rows], unseen, mine: [...mine] })', 'view: () => ({ rows: [...rows], unseen, mine: mine.filter((id) => rows.includes(id)) })'),
    'own messages only noted while following': edit('for (const m of messages) if (m.mine) mine.push(m.id);', 'for (const m of messages) if (m.mine && !reading) mine.push(m.id);'),
    'own messages limited like the rest': edit('view: () => ({ rows: [...rows], unseen, mine: [...mine] })', 'view: () => ({ rows: [...rows], unseen, mine: newest(mine) })'),
    'waiting messages dropped on return': edit('rows = newest(rows.concat(waiting));', ''),
    'only the last batch kept': edit('rows = newest(rows.concat(ids));', 'rows = newest(ids);'),
    'return replaces the rows': edit('rows = newest(rows.concat(waiting));', 'rows = waiting;'),
    'scrolling up twice resets the count': edit('reading = up;\n', 'reading = up;\n      if (up) unseen = 0;\n'),
    'rows move while there is room': edit('if (!reading) rows', 'if (!reading || rows.length < limit) rows'),
    'limit written in': edit('list.slice(-limit)', 'list.slice(-3)'),
    'rows worked out from the last id': edit('view: () => ({ rows: [...rows],', 'view: () => ({ rows: rows.map((_, i) => rows.at(-1) - rows.length + 1 + i),'),
  };
  for (const [name, create] of Object.entries(wrongs)) {
    let failed = 0;
    for (const c of checks) if (!(await c.passes(create))) failed++;
    assert.ok(failed > 0, name);
  }
});

test('right answers of other shapes pass', async () => {
  const fixed = code('fixed');
  for (const [from, to] of [
    ['rows = newest(rows.concat(ids));', '{ rows.push(...ids); rows.splice(0, rows.length - limit); }'],
    ['mine.push(m.id)', 'mine.unshift(m.id)'],
  ]) {
    assert.ok(fixed.includes(from), from);
    for (const c of checks) assert.equal(await c.passes(load(fixed.replace(from, to))), true, `${to}: ${c.name}`);
  }
});

test('ticking the box while she is reading applies at once', () => {
  assert.deepEqual(wrong('mine:on', 'read', 'hold:on', 'flood'), []);
  assert.deepEqual(wrong('mine:on', 'hold:on', 'read', 'hold:off', 'flood'), ['place']);
});

test('the counts stay true after a call and after jumping back', () => {
  assert.equal(summary(run(['ask', 'away', 'read'])).rows, summary(run(['ask', 'away'])).rows);
  assert.deepEqual(wrong('mine:on', 'hold:on', 'read', 'flood', 'flood', 'latest'), ['freeze']);
  assert.equal(minutesBehind(run(['away'])), 2);
  assert.equal(minutesBehind(run(['away', 'flood'])), 3);
  assert.deepEqual(wrong('live:on', 'ask', 'away'), ['mine']);
});

test('the clock on each row shows the view moving', () => {
  const at = (...actions) => stamp(run(actions).top);
  assert.notEqual(at(), at('flood'));
  assert.notEqual(at('hold:on', 'read', 'flood'), at('read', 'flood'));
  assert.notEqual(at('away'), at('live:on', 'away'));
});

test('a call leaves a held place alone', () => {
  for (const actions of [['read', 'hold:on'], ['live:on', 'hold:on', 'read']]) {
    const before = run(actions);
    const after = run([...actions, 'away']);
    assert.deepEqual([after.top, after.reading, after.behind, summary(after).waiting], [before.top, true, null, 2400]);
  }
});

test('ticking the limit trims the page at once', () => {
  assert.equal(summary(run(['flood', 'cap:on'])).rows, 200);
});

test('an answer that arrives during a call is announced', () => {
  assert.ok(run(['ask', 'away']).log.some((e) => e.text === 'Theo answers her question'));
});
