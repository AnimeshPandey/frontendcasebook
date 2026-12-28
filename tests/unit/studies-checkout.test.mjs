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
  assert.deepEqual(await failing(code('broken')), checks.filter((c, i) => i !== 0 && i !== 3).map((c) => c.name));
});

const edit = (...pairs) => pairs.reduce((src, [from, to]) => {
  assert.ok(src.includes(from), from);
  return src.replace(from, () => to);
}, code('fixed'));

const AFTER = "return SCREEN[status] ?? 'checking';";
const SILENT = "return 'checking'; // silence is not no";
const SEND = "return known === 'unknown' ? api.charge(id, order) : known;";
const SAVE = 'if (!saved) store.set(order, id); // saved before sending';

test('unsafe shortcuts do not pass', async () => {
  const unsafe = {
    'calls silence a failure': edit([SILENT, "return 'failed';"]),
    'calls silence paid': edit([SILENT, "return 'paid';"]),
    'forgets the id on silence': edit([SILENT, "store.set(order, null);\n      return 'failed';"]),
    'keeps a refused id': edit(["store.set(order, null);\n    return SCREEN", 'return SCREEN']),
    'forgets the id once paid': edit([AFTER, `if (status === 'paid') store.set(order, null);\n    ${AFTER}`]),
    'forgets the id on unknown': edit([AFTER, `if (status === 'unknown') store.set(order, null);\n    ${AFTER}`]),
    'saves the id only after the reply': edit([SAVE, ''], [SEND, "const result = known === 'unknown' ? await api.charge(id, order) : known;\n        store.set(order, id);\n        return result;"]),
    'locks in memory only': edit(['    pay(order) {\n      const saved = store.get(order);\n', '    pay(order) {\n      this.running ??= this.once(order).finally(() => { this.running = null; });\n      return this.running;\n    },\n    async once(order) {\n      const saved = store.get(order);\n      await null;\n']),
    'new id unless paid': edit([SEND, "if (known === 'paid') return known;\n        const next = saved ? crypto.randomUUID() : id;\n        store.set(order, next);\n        return api.charge(next, order);"]),
    'one id for every order': edit(['function createCheckout({ api, store }) {', "function createCheckout({ api, store: raw }) {\n  const store = { get: () => raw.get('one'), set: (k, v) => raw.set('one', v) };"]),
    'resume keeps a refused id': edit(["return id ? answer(order, () => api.check(id)) : 'ready';", "if (!id) return 'ready';\n      try { return SCREEN[await api.check(id)] ?? 'checking'; } catch { return 'checking'; }"]),
    'order number as the id': edit(['saved ?? crypto.randomUUID()', 'saved ?? order']),
    'pays again on resume': edit(["return id ? answer(order, () => api.check(id)) : 'ready';", "return id ? this.pay(order) : 'ready';"]),
  };
  const passed = [];
  for (const [name, src] of Object.entries(unsafe)) if (!(await failing(src)).length) passed.push(name);
  assert.deepEqual(passed, []);
});

test('other sound shapes pass', async () => {
  const sound = {
    'counter ids': edit(['saved ?? crypto.randomUUID()', 'saved ?? `${order}-${store.get(`n:${order}`) ?? 0}`'], [SAVE, `if (!saved) {\n        store.set(order, id);\n        store.set(\`n:\${order}\`, (store.get(\`n:\${order}\`) ?? 0) + 1);\n      }`]),
    'resends without asking': edit(["const known = saved ? await api.check(id) : 'unknown';", "const known = 'unknown';"]),
  };
  for (const [name, src] of Object.entries(sound)) assert.deepEqual(await failing(src), [], name);
});

test('a late refusal for an old id leaves the newer one alone', async () => {
  const kept = new Map();
  const sent = [];
  const create = load(code('fixed'));
  const app = create({
    store: { get: (k) => kept.get(k) ?? null, set: (k, v) => kept.set(k, v) },
    api: { check: async () => 'unknown', charge: (id) => new Promise((reply) => sent.push({ id, reply })) },
  });
  const settle = () => new Promise((done) => setImmediate(done));
  const first = app.pay('t1');
  const second = app.pay('t1');
  await settle();
  sent[0].reply('declined');
  await first;
  app.pay('t1');
  await settle();
  sent[1].reply('declined');
  await second;
  assert.equal(kept.get('t1'), sent[2].id);
});

test('every predict card answer is what the simulation does', () => {
  const cards = JSON.parse(fs.readFileSync(new URL('../../src/_data/studyCards.json', import.meta.url), 'utf8')).payment;
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const s = run(card.do);
    assert.deepEqual({ screen: s.screen, taken: s.charges.length * PRICE }, card.shows, card.ask);
  }
});
