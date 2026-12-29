import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromPage, fromSql, fromTests } from '../../src/assets/js/sandbox/shape.js';

test('a failed test says what was expected, and console lines follow the tests', () => {
  const result = fromTests({ status: 'failed', tests: [{ name: 'adds', pass: true }, { name: 'subtracts', pass: false, expected: '1', actual: '3' }], logs: [{ text: 'here' }] });
  assert.equal(result.summary, '1 of 2 tests pass.');
  assert.deepEqual(result.items.map((i) => [i.text, i.detail]), [['Pass: adds', ''], ['Fail: subtracts', 'Expected 1, got 3.'], ['Console: here', undefined]]);
});

test('code that does not run is an error with its line, not a failed test', () => {
  const result = fromTests({ status: 'error', tests: [], logs: [], error: { message: 'Unexpected token', line: 3 } });
  assert.deepEqual([result.status, result.summary], ['error', 'Unexpected token (line 3)']);
});

test('a time out is an error too', () => {
  assert.equal(fromTests({ status: 'timeout', tests: [], error: { message: 'Still running after 3000 ms, so it was stopped.', line: 0 } }).status, 'error');
});

test('a query that matches only the rows shown says so, and shows both tables', () => {
  const table = { columns: ['n'], rows: [[1]] };
  const result = fromSql({}, { pass: false, moreRows: true, got: table, want: table });
  assert.equal(result.status, 'failed');
  assert.equal(result.summary, 'Right on the rows shown, but not when more are added.');
  assert.deepEqual(result.tables.map((t) => t.label), ['Your result', 'Expected']);
});

test('a plan exercise lists the plan', () => {
  const result = fromSql({ plan: true }, { pass: true, steps: ['SEARCH orders USING INDEX i'] });
  assert.deepEqual(result.items, [{ text: 'Plan: SEARCH orders USING INDEX i' }]);
});

test('a page test names the test, what went wrong and where', () => {
  const tests = [{ id: 'a', name: 'shows the newest' }, { id: 'b', name: 'ends' }];
  const result = fromPage([{ id: 'a', pass: false, what: 'the list', expected: 'Rose', actual: 'Rowan', problems: [{ message: 'x is not defined', line: 4 }] }, { id: 'b', pass: false, stuck: 'main.js line 2' }], tests);
  assert.equal(result.items[0].detail, 'the list: expected Rose, got Rowan. x is not defined (line 4)');
  assert.equal(result.items[1].detail, 'A loop at main.js line 2 did not end.');
  assert.equal(result.summary, '0 of 2 tests pass.');
});

test('a page run cut short by a stuck loop does not count as passing', () => {
  const tests = [{ id: 'a', name: 'one' }, { id: 'b', name: 'two' }];
  assert.equal(fromPage([{ id: 'a', pass: true }], tests).status, 'failed');
});
