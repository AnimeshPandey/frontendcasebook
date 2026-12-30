import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/send-checks.mjs';
import { run, summary, can } from '../../src/assets/js/studies/send-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/send-${name}.js`, 'utf8');
const all = ['server', 'honest', 'once', 'draft', 'offline'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const everything = ['close', 'late', 'retry', 'undo', 'offline'];
const passing = (createOutbox) => checks.map((c) => c.passes(createOutbox));

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, action, failure] of [
    ['server', 'close', 'lost'],
    ['honest', 'late', 'lied'],
    ['once', 'retry', 'double'],
    ['draft', 'undo', 'gone'],
    ['offline', 'offline', 'claimed'],
  ]) {
    assert.deepEqual(without(fix, [action]).wrong, [failure], fix);
    assert.deepEqual(without(null, [action]).wrong, [], `${fix} on`);
  }
});

test('with every fix, any order goes right', () => {
  for (const order of [everything, [...everything].reverse()]) assert.deepEqual(without(null, order).wrong, [], order.join(' '));
  assert.equal(run(['close', 'server:on']).server, false);
  assert.equal(run(['server:on', 'close', 'restart']).server, true);
  assert.equal(can(run(['close'])).close, false);
});

test('the predict cards show what the model does', () => {
  const { send } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(send.length, 6);
  for (const c of send) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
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
  for (const [name, createOutbox] of Object.entries({
    'sends at once': variant(['later(() => attempt(id), delay);', 'attempt(id);']),
    'a repeat restarts the message': variant(['if (!mail.has(id)) {', "if (!mail.has(id) || mail.get(id).status === 'waiting') {"]),
    'a repeat after sending sends again': variant(['if (!mail.has(id)) {', "if (!mail.has(id) || mail.get(id).status === 'sent') {"]),
    'a repeat revives a cancelled one': variant(['if (!mail.has(id)) {', "if (!mail.has(id) || mail.get(id).status === 'cancelled') {"]),
    'unknown undo forgotten': variant(['mail.set(id, item);\n      return', 'if (mail.has(id)) mail.set(id, item);\n      return']),
    'late undo claims success': variant(["if (item.status !== 'sent') item.status", 'item.status']),
    'late undo hands the message back': variant(["message: item.status === 'cancelled' ? item.message : null", 'message: item.message']),
    'no message back': variant(["message: item.status === 'cancelled' ? item.message : null", 'message: null']),
    'the timer ignores undo': variant(["if (item.status !== 'waiting') return;", "if (item.status === 'sent') return;"]),
    'failure called sent': variant(["if (deliver(item.message)) item.status = 'sent';", "if (deliver(item.message) || true) item.status = 'sent';"]),
    'failure given up': variant(['else later(() => attempt(id), RETRY);', '']),
    'only one retry': variant(['function attempt(id) {', 'let tries = 0;\n  function attempt(id) {'], ['else later(', 'else if (!tries++) later(']),
    'unknown called waiting': variant(["?? 'unknown'", "?? 'waiting'"]),
  })) assert.ok(passing(createOutbox).includes(false), name);
});
