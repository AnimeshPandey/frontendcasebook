import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickDigest, buildDigest } from '../../scripts/send-newsletter.mjs';

const now = Date.parse('2026-12-21T03:30:00Z');
const c = (slug, publishedAt, status = 'live') => ({ slug, publishedAt, status, title: slug, track: 'react' });

test('the digest takes only unsent live cases from the last 7 days', () => {
  const cases = [c('old-bulk', '2026-12-12T12:10:59Z'), c('this-week', '2026-12-16T09:00:00Z'), c('sent', '2026-12-17T09:00:00Z'), c('draft', '2026-12-18T09:00:00Z', 'scheduled'), c('future', '2026-12-22T09:00:00Z')];
  const ledger = { sent: { 'sent:2026-12-17T09:00:00Z': {} } };
  assert.deepEqual(pickDigest(cases, ledger, now).map((x) => x.slug), ['this-week']);
});

test('one email names the case; several say how many', () => {
  assert.equal(buildDigest([c('a', 'x')], 'https://frontendcasebook.com/').subject, 'New case: a');
  const { subject, body } = buildDigest([c('a', 'x'), c('b', 'y')], 'https://frontendcasebook.com/');
  assert.equal(subject, '2 new cases this week');
  assert.match(body, /\(https:\/\/frontendcasebook\.com\/b\/\)/);
  assert.ok(!body.startsWith('---'), 'Buttondown rejects a body that starts with frontmatter');
});
