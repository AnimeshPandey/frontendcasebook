import { test } from 'node:test';
import assert from 'node:assert/strict';
import { helpers } from '../../packages/runbox/worker.js';
import { frameDocument, tooDeep } from '../../packages/runbox/index.js';

const { same, anyOrder, show } = helpers();

test('runbox: values compare by shape, and prototypes are ignored', () => {
  class Node { constructor(val) { this.val = val; this.next = null; } }
  assert.ok(same(new Node(1), { val: 1, next: null }));
  assert.ok(same(NaN, NaN));
  assert.ok(same(new Map([['a', [1]]]), new Map([['a', [1]]])));
  assert.ok(!same(new Map(), {}));
  assert.ok(!same([1, 2], [2, 1]));
  assert.ok(!same({ a: undefined }, {}));
  const loop = { n: 1 };
  loop.self = loop;
  const other = { n: 1 };
  other.self = other;
  assert.ok(same(loop, other));
});

test('runbox: any order uses each item once', () => {
  assert.ok(anyOrder([[1, 2], [3]], [[3], [1, 2]]));
  assert.ok(!anyOrder([1, 1, 2], [1, 2, 2]));
  assert.ok(!anyOrder(undefined, []));
});

test('runbox: shown values are short and survive cycles', () => {
  const loop = [1];
  loop.push(loop);
  assert.equal(show(loop), '[1,[circular]]');
  assert.equal(show([NaN, undefined, 2n]), '[NaN,undefined,2n]');
  assert.ok(show('x'.repeat(5000)).length < 520);
});

test('runbox: the frame has no network and never gets the site origin', () => {
  const html = frameDocument();
  assert.match(html, /default-src 'none'/);
  assert.doesNotMatch(html, /allow-same-origin|unsafe-eval/);
  assert.equal(html.match(/<\/script>/g).length, 1);
});

test('runbox: look-alikes do not pass', () => {
  assert.ok(!same(new Array(3), [1, 2, 3]));
  assert.ok(!anyOrder(new Array(3), [1, 2, 3]));
  assert.ok(!same(/zzz/, /a/));
  assert.ok(!same(new RangeError('x'), new TypeError('x')));
  assert.ok(!same(new ArrayBuffer(2), new ArrayBuffer(3)));
  assert.ok(same(new Map([[[1, 2], 'a']]), new Map([[[1, 2], 'a']])));
  assert.ok(!same(new Map([[[1, 2], 'a']]), new Map([[[2, 1], 'a']])));
  assert.ok(!same(Promise.resolve(1), Promise.resolve(2)));
});

test('runbox: deeply nested test data is refused before it can hang a run', () => {
  let list = null;
  for (let i = 0; i < 2000; i += 1) list = { next: list };
  assert.ok(tooDeep([{ args: [list] }]));
  assert.ok(!tooDeep([{ args: [[1, [2, [3]]]] }]));
});
