import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { runTool } = await import('../../src/assets/js/demos/one-query-forgot-the-tenant.js');

const numbers = (options) => runTool(options).rows.map((o) => o.number);

test('the query with no filter leaks, the other two do not', () => {
  assert.equal(runTool({ tool: 'biggest', policy: false }).leaked, true);
  assert.equal(runTool({ tool: 'list', policy: false }).leaked, false);
  assert.equal(runTool({ tool: 'find', policy: false }).leaked, false);
});

test('a policy under the query returns only the asker\'s rows', () => {
  assert.deepEqual(numbers({ tool: 'biggest', policy: true }), ['M-1041', 'M-1042']);
});

test('connecting as the owner skips the policy', () => {
  assert.equal(runTool({ tool: 'biggest', policy: true, asOwner: true }).leaked, true);
});

test('a session wide setting is inherited by a request that sets none', () => {
  assert.deepEqual(numbers({ tool: 'biggest', policy: true, forgot: true, wholeSession: true }), ['H-2210', 'H-2211']);
  assert.deepEqual(numbers({ tool: 'biggest', policy: true, forgot: true }), []);
  assert.equal(runTool({ tool: 'biggest', policy: true, wholeSession: true }).leaked, false);
});
