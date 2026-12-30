import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/cart-checks.mjs';
import { run, summary, can } from '../../src/assets/js/studies/cart-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/cart-${name}.js`, 'utf8');
const all = ['keep', 'max', 'tell', 'show', 'clear'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const everything = ['signin', 'same', 'price', 'sold', 'leave'];
const passing = (merge) => checks.map((c) => c.passes(merge));

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, action, failure] of [
    ['keep', 'signin', 'lost'],
    ['max', 'same', 'summed'],
    ['tell', 'price', 'surprise'],
    ['show', 'sold', 'vanished'],
    ['clear', 'leave', 'seen'],
  ]) {
    assert.deepEqual(without(fix, [action]).wrong, [failure], fix);
    assert.deepEqual(without(null, [action]).wrong, [], `${fix} on`);
  }
});

test('with every fix, any order goes right', () => {
  for (const order of [everything, [...everything].reverse()]) assert.deepEqual(without(null, order).wrong, [], order.join(' '));
  assert.equal(run(['signin', 'keep:on']).keep, false);
  assert.equal(run(['keep:on', 'signin', 'restart']).keep, true);
  assert.equal(can(run(['signin'])).signin, false);
});

test('the predict cards show what the model does', () => {
  const { cart } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(cart.length, 6);
  for (const c of cart) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
});

test('the starting code fails and the solution passes all six', () => {
  assert.deepEqual(passing(load(code('broken'))), [false, false, false, false, false, false]);
  assert.deepEqual(passing(load(code('fixed'))), [true, true, true, true, true, true]);
});

const variant = (...swaps) =>
  load(swaps.reduce((out, [from, to]) => {
    assert.ok(out.includes(from), from);
    return out.replace(from, to);
  }, code('fixed')));

test('"was" may be left out when nothing changed', () => {
  const merge = variant(['was: price === today.price ? null : price };', '...(price !== today.price && { was: price }) };']);
  assert.deepEqual(passing(merge), [true, true, true, true, true, true]);
});

test('near misses are rejected', () => {
  for (const [name, merge] of Object.entries({
    'adds the quantities': variant(['Math.max(qty, seen.get(id)?.asked ?? 0)', 'qty + (seen.get(id)?.asked ?? 0)']),
    'device quantity wins': variant(['Math.max(qty, seen.get(id)?.asked ?? 0)', 'qty']),
    'device lines first': variant(['[...saved, ...device]', '[...device, ...saved]']),
    'keeps the saved price as seen': variant(['{ asked: Math.max(qty, seen.get(id)?.asked ?? 0), price }', '{ asked: Math.max(qty, seen.get(id)?.asked ?? 0), price: seen.get(id)?.price ?? price }']),
    'no stock limit': variant(['Math.min(asked, today.left)', 'asked']),
    'drops sold out lines': variant(['  return { lines, total', '  return { lines: lines.filter((l) => l.qty), total']),
    'charges the price they saw': variant(['price: today.price, was', 'price, was']),
    'total of what was asked': variant(['line.qty * line.price', 'line.asked * line.price']),
    'was even when unchanged': variant(['price === today.price ? null : price', 'price']),
    'writes into the carts': variant(['const seen = new Map();', 'const seen = new Map();\n  for (const l of device) l.price = stock[l.id].price;']),
    'was is the highest price seen': variant(
      ['seen.set(id, { asked: Math.max(qty, seen.get(id)?.asked ?? 0), price });', 'seen.set(id, { asked: Math.max(qty, seen.get(id)?.asked ?? 0), price: Math.max(price, seen.get(id)?.price ?? 0) });'],
    ),
    'was is whichever price differs': variant(
      ['seen.set(id, { asked: Math.max(qty, seen.get(id)?.asked ?? 0), price });', 'seen.set(id, { asked: Math.max(qty, seen.get(id)?.asked ?? 0), price: price !== stock[id].price ? price : (seen.get(id)?.price ?? price) });'],
    ),
    'new lines sorted': variant(['const lines = [...seen].map(', 'const mine = saved.map((l) => l.id);\n  const lines = [...seen].sort(([a], [b]) => (mine.includes(a) || mine.includes(b) ? 0 : a.localeCompare(b))).map(']),
    'shared lines moved up': variant(['const lines = [...seen].map(', 'const both = (id) => [saved, device].every((c) => c.some((l) => l.id === id));\n  const lines = [...seen].sort(([a], [b]) => both(b) - both(a)).map(']),
    'writes the higher quantity into the device cart': variant(['const seen = new Map();', 'const seen = new Map();\n  for (const d of device) d.qty = Math.max(d.qty, saved.find((l) => l.id === d.id)?.qty ?? 0);']),
  })) assert.ok(passing(merge).includes(false), name);
});
