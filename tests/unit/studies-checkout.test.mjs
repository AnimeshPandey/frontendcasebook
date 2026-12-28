import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checks, load } from '../../src/assets/js/studies/checkout-checks.mjs';
import { PRICE, run } from '../../src/assets/js/studies/payment-sim.mjs';

const code = (name) => fs.readFileSync(new URL(`../../src/_includes/study-code/checkout-${name}.js`, import.meta.url), 'utf8');
const failing = async (src) => {
  const bad = [];
  for (const c of checks) if (!(await c.passes(load(src)))) bad.push(c.name);
  return bad;
};

test('the fixed checkout passes every check', async () => {
  assert.deepEqual(await failing(code('fixed')), []);
});

test('the broken checkout passes only the two easy ones', async () => {
  assert.deepEqual(await failing(code('broken')), [checks[1], checks[2], checks[4], checks[5]].map((c) => c.name));
});

const edit = (from, to) => {
  const src = code('fixed');
  assert.ok(src.includes(from), from);
  return src.replace(from, to);
};

test('shortcuts do not pass', async () => {
  const shortcuts = {
    'calls silence a failure': edit("return 'checking'; // silence is not no", "return 'failed';"),
    'calls silence paid': edit("return 'checking'; // silence is not no", "return 'paid';"),
    'keeps a refused id': edit("if (status === 'declined') store.set(order, null); // next try, new id", ''),
    'new id on every tap': edit('if (!id) {', 'if (true) {'),
    'pays again on resume': edit('return id ? answer(order, () => api.check(id))', 'return id ? this.pay(order)'),
    'id is not saved': edit('store.set(order, id); // saved before sending', ''),
    'shows any answer as done': edit("return SCREEN[status] ?? 'checking';", "return SCREEN[status] ?? 'paid';"),
    'order number as the id': edit('id = crypto.randomUUID();', 'id = order;'),
  };
  for (const [name, src] of Object.entries(shortcuts)) assert.ok((await failing(src)).length, name);
});

test('other sound shapes pass', async () => {
  const counter = edit('id = crypto.randomUUID();', "id = `${order}-${store.get(`n:${order}`) ?? 0}`;\n        store.set(`n:${order}`, (store.get(`n:${order}`) ?? 0) + 1);");
  const askFirst = edit('return answer(order, () => api.charge(id, order));', "return answer(order, async () => {\n        const seen = await api.check(id).catch(() => 'unknown');\n        return seen === 'unknown' || seen === 'declined' ? api.charge(id, order) : seen;\n      });");
  assert.deepEqual(await failing(counter), [], 'counter ids');
  assert.deepEqual(await failing(askFirst), [], 'asks before paying');
});

test('every predict card answer is what the simulation does', () => {
  const cards = JSON.parse(fs.readFileSync(new URL('../../src/_data/studyCards.json', import.meta.url), 'utf8')).payment;
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const s = run(card.do);
    assert.deepEqual({ screen: s.screen, taken: s.charges.length * PRICE }, card.shows, card.ask);
  }
});
