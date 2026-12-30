import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/bank-checks.mjs';
import { run, summary } from '../../src/assets/js/studies/bank-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/bank-${name}.js`, 'utf8');
const all = ['wake', 'ask', 'redirect', 'tell'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const passing = async (create) => {
  const out = [];
  for (const c of checks) out.push(await c.passes(create));
  return out;
};

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['wake', ['pay', 'back'], 'frozen'],
    ['ask', ['pay', 'cancel'], 'thanked'],
    ['redirect', ['post:on', 'pay', 'approve'], 'lost'],
    ['tell', ['framed:on', 'pay', 'approve'], 'nested'],
  ]) {
    assert.deepEqual(without(fix, actions).wrong, [failure], fix);
    assert.deepEqual(without(null, actions).wrong, [], `${fix} on`);
  }
});

test('the boxes are chosen before paying, and a frame has no Back', () => {
  assert.equal(run(['pay', 'ask:on']).ask, false);
  assert.equal(run(['framed:on', 'pay', 'back']).screen, 'bank');
  assert.equal(run(['ask:on', 'pay', 'approve', 'restart']).ask, true);
  assert.equal(run(['ask:on', 'pay', 'approve', 'restart']).screen, 'basket');
});

test('a cancelled payment thanked inside the frame is flagged', () => {
  assert.deepEqual(run(['framed:on', 'pay', 'cancel']).wrong, ['nested', 'thanked']);
  assert.deepEqual(run(['framed:on', 'ask:on', 'pay', 'cancel']).wrong, ['nested']);
  assert.equal(run(['framed:on', 'ask:on', 'pay', 'cancel']).inner, 'retry');
  assert.equal(run(['wake:on', 'pay', 'back']).came, 'back');
});

test('the predict cards show what the model does', () => {
  const { bank } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(bank.length, 6);
  for (const c of bank) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
});

test('the starting code fails and the solution passes all six', async () => {
  assert.deepEqual(await passing(load(code('broken'))), [false, false, false, false, false, false]);
  assert.deepEqual(await passing(load(code('fixed'))), [true, true, true, true, true, true]);
});

const edit = (from, to) => {
  assert.ok(code('fixed').includes(from), from);
  return load(code('fixed').replace(from, to));
};

test('near misses are rejected', async () => {
  for (const [name, create] of Object.entries({
    'ignores the answer on restore': edit('if (persisted) await check(shop.paymentId);', "if (persisted) {\n        await shop.status(shop.paymentId);\n        shop.show('basket');\n      }"),
    'paid before asking': edit('await check(query.id);', "shop.show('paid');\n      await check(query.id);"),
    'origin by prefix': edit('event.origin !== shop.origin', '!event.origin.startsWith(shop.origin)'),
    'data by part': edit("event.data !== '3ds-done'", "!event.data.includes('3ds')"),
    'framed only with a session': edit('if (shop.framed())', 'if (shop.framed() && shop.session())'),
    'only resets the button': edit('if (persisted) await check(shop.paymentId);', "if (persisted) shop.show('basket');"),
    'checks on every show': edit('if (persisted) await', 'await'),
    'believes the address': edit('await check(query.id);', "if (query.redirect_status === 'succeeded') return shop.show('paid');\n      await check(query.id);"),
    'unreachable reads as failed': edit("catch {\n      shop.show('pending');", "catch {\n      shop.show('retry');"),
    'processing reads as paid': edit("processing: 'pending'", "processing: 'paid'"),
    'needs a session': edit('await check(query.id);', "if (!shop.session()) return shop.show('basket');\n      await check(query.id);"),
    'ignores the address': edit('await check(query.id);', 'await check(shop.paymentId);'),
    'draws inside the frame': edit("return shop.tellParent('3ds-done', shop.origin);", "shop.tellParent('3ds-done', shop.origin);"),
    'tells anyone': edit("shop.tellParent('3ds-done', shop.origin)", "shop.tellParent('3ds-done', '*')"),
    'any origin': edit('event.origin !== shop.origin || ', ''),
    'any message': edit(" || event.data !== '3ds-done'", ''),
  })) assert.ok((await passing(create)).includes(false), name);
});
