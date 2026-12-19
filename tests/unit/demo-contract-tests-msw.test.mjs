import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runCase } from '../../src/assets/js/demos/contract-tests-msw.js';

test('contract-tests-msw demo: only the schema-checked fixture fails after the rename', () => {
  assert.equal(runCase('broken', true).test.pass, true);
  assert.equal(runCase('fixed', true).test.pass, false);
  assert.equal(runCase('fixed', false).test.pass, true);
  assert.equal(runCase('broken', true).prod, 'undefined');
  assert.equal(runCase('broken', false).prod, 'Jane Doe');
});
