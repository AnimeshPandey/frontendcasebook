import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pickDigest, buildDigest, pickBroken } from '../../scripts/send-newsletter.mjs';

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

const broken = (slug, ready = true) => ({ slug, ready, code: ['const a = 1;', 'a = 2;'], question: 'What throws?' });

test('the broken snippet must be marked ready, about a live case, and not sent before', () => {
  const cases = [c('live-one', '2026-12-12T00:00:00Z'), c('sent-one', '2026-12-12T00:00:00Z'), c('later', '2027-01-01T00:00:00Z', 'scheduled'), c('unread', '2026-12-12T00:00:00Z')];
  const items = [broken('unread', false), broken('later'), broken('sent-one'), broken('live-one')];
  assert.equal(pickBroken(items, cases, { sent: {}, broken: { 'sent-one': {} } }).slug, 'live-one');
  assert.equal(pickBroken([broken('unread', false)], cases, { sent: {} }), undefined);
});

test('the broken snippet opens the email, with its question and where the answer is', () => {
  const url = 'https://frontendcasebook.com/';
  const { body } = buildDigest([c('a', 'x')], url, broken('b'));
  assert.ok(body.startsWith('## One broken thing\n\n```js\nconst a = 1;\na = 2;\n```\n\nWhat throws?'));
  assert.match(body, /\(https:\/\/frontendcasebook\.com\/b\/\)/);
  assert.ok(!buildDigest([c('a', 'x')], url).body.includes('One broken thing'));
});

test('every queued snippet names a case and has at most ten lines', () => {
  const items = JSON.parse(readFileSync(new URL('../../src/_data/newsletter-broken.json', import.meta.url)));
  const slugs = new Set(JSON.parse(readFileSync(new URL('../../src/_data/manifest.json', import.meta.url))).cases.map((x) => x.slug));
  for (const item of items) {
    assert.ok(slugs.has(item.slug), item.slug);
    assert.ok(item.code.length > 0 && item.code.length <= 10, item.slug);
    assert.ok(item.question.endsWith('?'), item.slug);
  }
});
