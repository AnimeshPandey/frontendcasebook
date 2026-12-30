import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/leave-checks.mjs';
import { run, summary, can } from '../../src/assets/js/studies/leave-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/leave-${name}.js`, 'utf8');
const all = ['keep', 'warn', 'undo', 'honest', 'list'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const everything = ['cancel', 'remove', 'mistake', 'status', 'records'];
const passing = (status) => checks.map((c) => c.passes(status));

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, action, failure] of [
    ['keep', 'cancel', 'cut'],
    ['warn', 'remove', 'billed'],
    ['undo', 'mistake', 'gone'],
    ['honest', 'status', 'early'],
    ['list', 'records', 'hidden'],
  ]) {
    assert.deepEqual(without(fix, [action]).wrong, [failure], fix);
    assert.deepEqual(without(null, [action]).wrong, [], `${fix} on`);
  }
});

test('a ticked box is never contradicted on screen', () => {
  for (const action of ['remove', 'mistake', 'records']) {
    assert.doesNotMatch(summary(run(['honest:on', action])).title + summary(run(['honest:on', action])).server, /Account deleted|All deleted|erased/, `honest ${action}`);
    assert.equal(summary(run(['undo:on', action])).title === 'Account deleted', false, `undo ${action}`);
    assert.doesNotMatch(summary(run(['undo:on', action])).server, /entries erased|invoices only/, `undo ${action}`);
  }
  assert.equal(run(['mistake']).store, 'not used here');
});

test('with every fix, any order goes right', () => {
  for (const order of [everything, [...everything].reverse()]) assert.deepEqual(without(null, order).wrong, [], order.join(' '));
  assert.equal(run(['cancel', 'keep:on']).keep, false);
  assert.equal(run(['keep:on', 'cancel', 'restart']).keep, true);
  assert.equal(can(run(['cancel'])).cancel, false);
});

test('the predict cards show what the model does', () => {
  const { leave } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(leave.length, 6);
  for (const c of leave) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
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

test('near misses are rejected', () => {
  for (const [name, status] of Object.entries({
    'cancel ends premium': variant(["&& now < paidUntil,", "&& now < paidUntil && cancelledAt === null,"]),
    'paid on the last day too long': variant(['now < paidUntil', 'now <= paidUntil']),
    'a day more to undo': variant(['now < undoUntil', 'now <= undoUntil']),
    'no premium while closing': variant(["(state === 'active' || state === 'closing')", "state === 'active'"]),
    'erased when the grace ends': variant(["now < undoUntil ? 'closing' : 'erasing'", "now < undoUntil ? 'closing' : 'erased'"]),
    'erased once a date exists': variant(['erasedAt !== null && now >= erasedAt', 'erasedAt !== null']),
    'day zero read as missing': variant(['deleteAskedAt === null ? null', '!deleteAskedAt ? null']),
    'store stops on delete': variant(["billing === 'own' && deleteAskedAt !== null", 'deleteAskedAt !== null']),
    'own keeps charging': variant(["|| (billing === 'own' && deleteAskedAt !== null)", '']),
    'never asks to cancel in the store': variant(["billing === 'store' && cancelledAt === null", 'false']),
    'charges again once erasing': variant(["billing === 'own' && deleteAskedAt !== null", "billing === 'own' && (state === 'closing' || state === 'erased')"]),
    'store warning gone while erasing': variant(["cancelledAt === null,\n  };", "cancelledAt === null && state !== 'erasing',\n  };"]),
    'no charge date once it has passed': variant(['stopped ? null', 'stopped || now >= paidUntil ? null']),
    'store warning gone after the paid date': variant(["cancelledAt === null,\n  };", "cancelledAt === null && now < paidUntil,\n  };"]),
    'premium never ends': variant(['&& now < paidUntil,', "&& (now < paidUntil || (state === 'active' && cancelledAt === null)),"]),
    'a day zero cancel is ignored': variant(['const stopped = cancelledAt !== null', 'const stopped = !!cancelledAt'], ["billing === 'store' && cancelledAt === null", "billing === 'store' && !cancelledAt"]),
    'closing wins over erased': variant(['erasedAt !== null && now >= erasedAt', 'erasedAt !== null && now >= erasedAt && now >= undoUntil']),
    'writes on the account': variant(['const undoUntil', 'account.seen = now;\n  const undoUntil']),
  })) assert.ok(passing(status).includes(false), name);
});
