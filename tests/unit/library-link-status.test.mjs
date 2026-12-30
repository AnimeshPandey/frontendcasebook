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
  for (const v of ['ok', 'moved', 'paywalled']) assert.equal(linkStatus('archived', v, true), null);
});

// A 403, 429, 451 or 503 says nothing about the article: a rate limit must not undo an archive.
test('a refused request does not bring a dead page back', () => {
  assert.equal(linkStatus('archived', 'blocked', true), 'archived');
  assert.equal(linkStatus('dead', 'blocked', false), 'dead');
  assert.equal(linkStatus('unreachable', 'blocked', false), null);
  assert.equal(linkStatus(undefined, 'blocked', false), null);
});
