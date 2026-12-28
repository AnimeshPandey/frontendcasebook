import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROJECTS, searchUrl, byDay } from '../../src/assets/js/releases.mjs';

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
