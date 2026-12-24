import test from 'node:test';
import assert from 'node:assert/strict';
import { linkStatus } from '../../scripts/lib/links.mjs';

test('a dead page with an archived copy is archived, without one dead', () => {
  assert.equal(linkStatus(undefined, 'dead', true), 'archived');
  assert.equal(linkStatus(undefined, 'dead', false), 'dead');
});

test('a timeout does not undo an archive already in use (#186)', () => {
  assert.equal(linkStatus('archived', 'unreachable', true), 'archived');
  assert.equal(linkStatus(undefined, 'unreachable', true), 'unreachable');
});

test('a page that answers again loses its status', () => {
  for (const v of ['ok', 'moved', 'blocked', 'paywalled']) assert.equal(linkStatus('archived', v, true), null);
});
