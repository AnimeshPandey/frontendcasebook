import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/coedit-checks.mjs';
import { run, summary } from '../../src/assets/js/studies/coedit-sim.mjs';

const at = (...actions) => summary(run(actions));
const source = (kind) => fs.readFileSync(new URL(`../../src/_includes/study-code/coedit-${kind}.js`, import.meta.url), 'utf8');

test('each fix stops the problem its break causes', () => {
  for (const [fix, actions, wrong] of [
    ['anchor', ['jonas', 'type'], 'cursor'],
    ['apart', ['both'], 'mixed'],
    ['own', ['type', 'jonas', 'undo'], 'undo'],
    ['changes', ['tunnel', 'type', 'jonas', 'tunnel'], 'overwrite'],
  ]) {
    assert.deepEqual(run(actions).wrong, [wrong]);
    assert.deepEqual(run([`${fix}:on`, ...actions]).wrong, [], fix);
  }
});

test('the page reads as each break and fix says', () => {
  assert.equal(at('jonas', 'type').page, 'Big Yard sale Su at 10nday');
  assert.equal(at('apart:on', 'both').page, 'Yard sale Sunday at 10, bring bags');
  assert.equal(at('changes:on', 'tunnel', 'type', 'jonas', 'tunnel').page, 'Big Yard sale Sunday at 10');
});

test('undo still works after a reconnect', () => {
  assert.equal(at('changes:on', 'own:on', 'type', 'tunnel', 'tunnel', 'undo').page, 'Yard sale Sunday');
});

test('words typed offline do not move when they arrive', () => {
  const offline = run(['changes:on', 'jonas', 'tunnel', 'type']);
  assert.equal(summary(run(['changes:on', 'jonas', 'tunnel', 'type', 'tunnel'])).page, summary(offline).page);
});

test('typing and undoing many times leaves the line as it was', () => {
  const actions = ['anchor:on', 'own:on'];
  for (let i = 0; i < 5; i++) actions.push('type', 'undo', 'type', 'type', 'undo', 'undo');
  assert.deepEqual(at(...actions, 'undo'), { page: 'Yard sale Sunday', wrong: 0 });
});

test('the broken code fails every check and the fixed code passes every one', async () => {
  for (const c of checks) {
    assert.equal(await c.passes(load(source('broken'))), false, `broken passes: ${c.name}`);
    assert.equal(await c.passes(load(source('fixed'))), true, `fixed fails: ${c.name}`);
  }
});

test('near misses are caught', async () => {
  const fixed = source('fixed');
  const edit = (from, to) => {
    assert.ok(fixed.includes(from), from);
    return load(fixed.replace(from, to));
  };
  const wrongs = {
    'records its own undos': edit(' && !op.undo', ''),
    'records everyone': edit('op.by === me && ', ''),
    'ignores removals': edit('const gone = removed.has(id);', 'const gone = type !== \'add\';'),
    'forgets additions': edit('else removed.delete(op.id);', ''),
    'only the first change per letter': edit('mine.push(op);', 'mine.some((m) => m.id === op.id) || mine.push(op);'),
    'returns an op without your name': load(fixed.replaceAll('by: me, undo: true', 'undo: true')),
    'gives up at the first skip': edit('      }\n      return null;', '        return null;\n      }\n      return null;'),
  };
  for (const [name, create] of Object.entries(wrongs)) {
    const passed = [];
    for (const c of checks) passed.push(await c.passes(create));
    assert.ok(passed.includes(false), `passes everything: ${name}`);
  }
});

test('each predict card shows what the simulation does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).coedit;
  assert.ok(cards.length >= 5);
  for (const card of cards) assert.deepEqual(summary(run(card.do)), card.shows, card.ask);
});
