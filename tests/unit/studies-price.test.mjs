import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/price-checks.mjs';
import { run, summary, can } from '../../src/assets/js/studies/price-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/price-${name}.js`, 'utf8');
const all = ['batch', 'stale', 'fill', 'once', 'trim'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const everything = ['burst', 'tunnel', 'back', 'replay', 'day'];
const passing = (createFeed) => checks.map((c) => c.passes(createFeed));

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, action, failure] of [
    ['batch', 'burst', 'busy'],
    ['stale', 'tunnel', 'stale'],
    ['fill', 'back', 'joined'],
    ['once', 'replay', 'double'],
    ['trim', 'day', 'heavy'],
  ]) {
    assert.deepEqual(without(fix, [action]).wrong, [failure], fix);
    assert.deepEqual(without(null, [action]).wrong, [], `${fix} on`);
  }
});

test('with every fix, any order goes right', () => {
  for (const order of [everything, [...everything].reverse()]) assert.deepEqual(without(null, order).wrong, []);
});

test('each thing happens once, and the boxes are locked after the first', () => {
  const state = run(['burst', 'batch:on', 'burst']);
  assert.equal(can(state).burst, false);
  assert.equal(state.batch, false);
  assert.equal(state.log.length, 2);
});

test('start again keeps the boxes and clears the rest', () => {
  const state = run(['fill:on', 'tunnel', 'restart']);
  assert.equal(state.fill, true);
  assert.deepEqual(state.wrong, []);
  assert.equal(can(state).tunnel, true);
});

test('the fixed feed passes every check and the broken one does not', () => {
  assert.deepEqual(passing(load(code('fixed'))), checks.map(() => true));
  assert.ok(passing(load(code('broken'))).filter(Boolean).length <= 1);
});

test('a feed that draws the latest price only, without high and low, fails the first check', () => {
  const weak = code('fixed').replace('high: high ?? price, low: low ?? price', 'high: price, low: price');
  assert.equal(checks[0].passes(load(weak)), false);
});

test('each predict card shows what the demo really does', () => {
  const { price } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(price.length, 6);
  for (const card of price) assert.deepEqual(summary(run(card.do)), card.shows, card.ask);
});
