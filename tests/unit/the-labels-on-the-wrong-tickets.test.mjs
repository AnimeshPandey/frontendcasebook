import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-labels-on-the-wrong-tickets.js');

const page = readFileSync(new URL('../../src/cases/the-labels-on-the-wrong-tickets/index.njk', import.meta.url), 'utf8');
const blocks = [...page.matchAll(/<pre class="case-code"><code>([\s\S]*?)<\/code><\/pre>/g)]
  .map((m) => m[1].replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&'));
const load = (code) => import(`data:text/javascript,${encodeURIComponent(code)}`);
const { apply: byPosition } = await load(blocks[0]);
const { apply: byId } = await load(blocks[1]);

const tickets = [{ id: 't-1' }, { id: 't-2' }, { id: 't-3' }];
const ok = (id, text) => ({ custom_id: id, result: { type: 'succeeded', message: { content: [{ type: 'text', text }] } } });
const blocks_ = (id, content) => ({ custom_id: id, result: { type: 'succeeded', message: { content } } });
const failed = (id, type) => ({ custom_id: id, result: { type } });
const results = [ok('t-1', 'account'), ok('t-2', 'billing\n'), ok('t-3', 'bug')];
const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map((order) => order.map((i) => results[i]));

test('the demo is wrong by position only when the order or an expiry says so', () => {
  assert.equal(play({ byId: false, run: 'ordered' }).wrong, 0);
  assert.equal(play({ byId: false, run: 'shuffled' }).wrong, 4);
  assert.equal(play({ byId: false, run: 'expired' }).wrong, 1);
  for (const run of ['ordered', 'shuffled', 'expired']) assert.equal(play({ byId: true, run }).wrong, 0);
  assert.equal(play({ byId: true, run: 'expired' }).retry, 1);
});

test('matching by position is right in one order and wrong in the others', () => {
  const right = (rows) => rows.map((row) => row.label.trim()).join() === 'account,billing,bug';
  assert.deepEqual(orders.map((lines) => right(byPosition(tickets, lines))), [true, false, false, false, false, false]);
});

test('matching by id gives the same labels in every order', () => {
  for (const lines of orders) {
    const { done, again } = byId(tickets, lines);
    assert.deepEqual(done.map((t) => `${t.id}:${t.label}`), ['t-1:account', 't-2:billing', 't-3:bug']);
    assert.deepEqual(again, []);
  }
});

test('it sets aside what did not succeed and what never came', () => {
  const { done, again } = byId(tickets, [failed('t-3', 'expired'), ok('t-1', 'account')]);
  assert.deepEqual(done.map((t) => t.id), ['t-1']);
  assert.deepEqual(again, [{ id: 't-2', why: 'missing' }, { id: 't-3', why: 'expired' }]);
  for (const type of ['errored', 'canceled']) assert.deepEqual(byId([{ id: 't-1' }], [failed('t-1', type)]).again, [{ id: 't-1', why: type }]);
});

test('it stops on a file that does not add up', () => {
  assert.throws(() => byId(tickets, [...results, ok('t-9', 'bug')]), /nobody asked for: t-9/);
  assert.throws(() => byId(tickets, [...results, ok('t-1', 'bug')]), /two results for t-1/);
});

test('it reads the text block wherever it is, and sets aside a reply with none', () => {
  const one = [{ id: 't-1' }];
  const thought = blocks_('t-1', [{ type: 'thinking', thinking: 'a reset' }, { type: 'text', text: 'account' }]);
  assert.equal(byId(one, [thought]).done[0].label, 'account');
  for (const content of [[], [{ type: 'text', text: '  ' }]]) {
    assert.deepEqual(byId(one, [blocks_('t-1', content)]).again, [{ id: 't-1', why: 'no text' }]);
  }
});
