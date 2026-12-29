import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROJECTS, searchUrl, byDay, latest, news } from '../../src/assets/js/releases.mjs';

const item = (repo, number, mergedAt, title = `Change ${number}`) => ({
  repository_url: `https://api.github.com/repos/${repo}`,
  html_url: `https://github.com/${repo}/pull/${number}`,
  number,
  title,
  pull_request: { merged_at: mergedAt },
});
const utc = (iso) => iso.slice(0, 10);

test('asks only for merged pull requests in the listed public repositories', () => {
  const q = new URL(searchUrl(['a/one', 'b/two'], 3)).searchParams;
  assert.equal(q.get('q'), 'is:pr is:merged repo:a/one repo:b/two');
  assert.equal(q.get('page'), '3');
  assert.ok(PROJECTS.every((p) => /^(AnimeshPandey|frontendcasebook)\//.test(p)));
});

test('groups by day, then project, newest first', () => {
  const days = byDay([item('a/one', 1, '2026-12-27T10:00:00Z'), item('b/two', 7, '2026-12-28T09:00:00Z'), item('a/one', 2, '2026-12-28T11:00:00Z'), item('a/one', 3, '2026-12-28T08:00:00Z')], utc);
  assert.deepEqual([...days.keys()], ['2026-12-28', '2026-12-27']);
  assert.deepEqual([...days.get('2026-12-28').keys()], ['one', 'two']);
  assert.deepEqual(days.get('2026-12-28').get('one').map((r) => r.number), [2, 3]);
});

test('leaves out a result that was never merged', () => {
  assert.equal(byDay([item('a/one', 1, null)], utc).size, 0);
});

test('keeps the newest changes a visitor can see', () => {
  const items = [item('a/one', 1, '2026-12-27T10:00:00Z', 'Add a case'), item('a/one', 2, '2026-12-28T10:00:00Z', 'CI: shard the tests'), item('a/one', 3, '2026-12-29T10:00:00Z', 'Guides: add focus'), item('a/one', 4, null)];
  assert.deepEqual(latest(items), [{ title: 'Guides: add focus', at: '2026-12-29T10:00:00Z' }, { title: 'Add a case', at: '2026-12-27T10:00:00Z' }]);
  assert.equal(latest(items, 1).length, 1);
});

const two = [{ title: 'Newest', at: '2026-12-29T10:00:00Z' }, { title: 'Older', at: '2026-12-28T10:00:00Z' }];
const NOW = Date.parse('2026-12-30T00:00:00Z');

test('a first visit hears only about a recent change, and gets no dot', () => {
  assert.deepEqual(news(two, null, NOW), { title: 'Newest', at: two[0].at, count: 0, say: true });
  assert.equal(news(two, null, NOW + 30 * 864e5), null);
});

test('counts what is new and speaks at most once a day', () => {
  assert.equal(news(two, two[1].at, NOW).count, 1);
  assert.equal(news(two, two[1].at, NOW).say, true);
  assert.equal(news(two, '2026-12-29T01:00:00Z', NOW).say, false);
  assert.equal(news(two, two[0].at, NOW), null);
});

test('says more than it holds only when the list is full', () => {
  assert.equal(news(two, '2026-12-01T00:00:00Z', NOW).more, false);
  const full = Array.from({ length: 20 }, () => two[0]);
  assert.equal(news(full, '2026-12-01T00:00:00Z', NOW).more, true);
});

test('stays quiet without storage or changes', () => {
  assert.equal(news(two, undefined, NOW), null);
  assert.equal(news([], null, NOW), null);
  assert.equal(news(undefined, null, NOW), null);
});
