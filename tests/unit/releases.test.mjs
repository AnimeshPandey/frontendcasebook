import { test } from 'node:test';
import assert from 'node:assert/strict';
import releaseLog from '../../lib/releases-log.js';
import { PROJECTS, searchUrl, kind, fromSearch, merge, byDay, renderDays, renderNew, latest, news } from '../../src/assets/js/releases.mjs';

const { parse, log: build } = releaseLog;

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

test('says what kind of change a title is', () => {
  const expected = {
    new: ['Add a case on batch results matched to records by position', 'New case: a token issued for one service opens another', 'Studies: add the link preview study and fix how solutions are shown', 'Two new cases: a lost order event, and a slow one', 'Book chapter 183 is live: keyboard shortcuts that leave typing alone', 'feat(search): find tapes', 'Four guides: storage and observers', 'Three component design guides: tree view, dialog', 'Chapter 161: an MCP server', 'Publish a guide on caching'],
    fixed: ['Fix a saved progress file losing large saves when loaded', 'Keep case search results steady when guides are added', 'fix(nav): the menu stays open', 'Guides: stop the table pushing the page sideways'],
    improved: ['Practise choosing an index, judged from the query plan', 'Search finds the reply box case when asked about auto resize', 'Say that the trace table is empty before the first row', 'Build the cards from one list', 'Point seven moved sources at their new addresses', 'Docs on your phone'],
    behind: ['CI: shard the tests', 'Tests: cover the drill filter', 'chore: refresh the shelf', 'docs(readme): list the tools', 'build: pin the browser', 'ci: faster', 'Release v3.18.0: chapters 175 to 178', 'Merge pull request #36 from a/b', 'Publish url-state-shared-filters', 'Publish icu-plurals-polish, scroll-restoration-client-routing'],
  };
  for (const [want, titles] of Object.entries(expected)) {
    for (const title of titles) assert.equal(kind(title), want, title);
  }
  assert.equal(kind('Seat Casey on the card', 1), 'new', 'a change that adds a page is new');
  assert.equal(kind('CI: add a page check', 2), 'behind', 'behind the scenes wins');
});

test('reads search results, keeping the built entry that knows its pages', () => {
  const live = fromSearch([item('a/one', 1, '2026-12-27T10:00:00Z', 'Add a case'), item('a/one', 2, null), item('b/two', 7, '2026-12-28T09:00:00Z', 'Fix it')]);
  assert.deepEqual(live.map((e) => [e.project, e.number, e.kind]), [['one', 1, 'new'], ['two', 7, 'fixed']]);
  const built = { ...live[0], pages: [{ url: '/a/', title: 'A', type: 'Case' }] };
  const all = merge([built], live);
  assert.deepEqual(all.map((e) => e.number), [7, 1]);
  assert.equal(all[1].pages.length, 1);
});

test('groups by day, newest first', () => {
  const days = byDay(fromSearch([item('a/one', 1, '2026-12-27T10:00:00Z'), item('b/two', 7, '2026-12-28T09:00:00Z'), item('a/one', 2, '2026-12-28T11:00:00Z')]), utc);
  assert.deepEqual([...days.keys()], ['2026-12-28', '2026-12-27']);
  assert.deepEqual(days.get('2026-12-28').map((e) => e.number), [2, 7]);
});

const entry = (more) => ({ at: '2026-12-28T10:00:00Z', project: 'frontendcasebook', number: 5, title: 'Add a case', url: 'https://github.com/a/b/pull/5', kind: 'new', pages: [], ...more });

test('leads with the page a change added, and writes every title as text', () => {
  const page = { url: '/x/', title: 'The <X> page', type: 'Case' };
  const html = renderDays([['2026-12-28', [entry({ pages: [page], title: '<img src=x onerror=alert(1)>' })]]]);
  assert.match(html, /<a class="rel-title" href="\/x\/">The &#60;X&#62; page<\/a>/);
  assert.match(html, /<span class="rel-what">Case<\/span>/);
  assert.doesNotMatch(html, /<img/);
  assert.match(renderDays([['2026-12-28', [entry({ url: 'javascript:alert(1)' })]]]), /href="#"/);
  assert.match(renderDays([['2026-12-28', [entry({ url: '//elsewhere.test/x' })]]]), /href="#"/);
});

test('names several pages and folds work behind the scenes', () => {
  const pages = [1, 2, 3].map((n) => ({ url: `/s/${n}/`, title: `Study ${n}`, type: 'Study' }));
  const html = renderDays([['2026-12-28', [entry({ pages }), entry({ kind: 'behind', title: 'CI: x' }), entry({ kind: 'behind', title: 'CI: y' })]]]);
  assert.match(html, /3 studies/);
  assert.equal(html.match(/<li><a href="\/s\//g).length, 3);
  assert.match(html, /<details class="rel-behind"><summary>2 changes behind the scenes/);
  assert.match(renderDays([['2026-12-28', [entry({ kind: 'behind' })]]], { on: new Set(['behind']) }), /<details class="rel-behind" open>/);
  assert.equal(renderDays([['2026-12-28', [entry()]]], { on: new Set(['fixed']) }), '');
});

test('lists the pages that opened, once each, under their type', () => {
  const page = (url, type) => ({ url, title: `<${url}>`, type });
  const html = renderNew([['2026-12-29', [entry({ pages: [page('/a/', 'Case'), page('/s/', 'Study')] })]], ['2026-12-28', [entry({ pages: [page('/a/', 'Case')] }), entry()]]]);
  assert.deepEqual([...html.matchAll(/<h3>([^<]+)/g)].map((m) => m[1]), ['Cases', 'Studies']);
  assert.equal(html.match(/<li>/g).length, 2);
  assert.equal(html.match(/<h2>/g).length, 1);
  assert.match(html, />&#60;\/a\/&#62;<\/a>/);
});

test('builds the Casebook log: added pages are linked, a case is listed the day it is published', () => {
  const commits = parse('\x01aaa\t2026-12-29T23:00:00+05:30\tAdd a case (#648)\nA\tsrc/cases/now/index.njk\nM\tsrc/guides/a/old.md\n\x01bbb\t2026-12-28T10:00:00Z\tPublish later-one\n\x01ccc\t2026-12-20T10:00:00Z\tAdd a scheduled case (#600)\nA\tsrc/cases/later-one/index.njk\nA\tsrc/guides/a/new.md\n');
  assert.deepEqual(commits[0], { hash: 'aaa', at: '2026-12-29T17:30:00.000Z', title: 'Add a case', number: 648, added: ['src/cases/now/index.njk'] });
  const page = (inputPath, url, title) => ({ inputPath, url, data: { title } });
  const items = build({
    commits,
    kind,
    url: (u) => u,
    now: Date.parse('2026-12-30T00:00:00Z'),
    pages: [page('./src/cases/now/index.njk', '/now/', 'Now'), page('./src/cases/later-one/index.njk', '/later-one/', 'Later'), page('./src/guides/a/new.md', '/guides/a/new/', 'A guide')],
    cases: [
      { slug: 'now', title: 'Now', principle: 'Now it is.', status: 'live', publishedAt: '2026-12-29T17:00:00Z' },
      { slug: 'later-one', title: 'Later', principle: 'Later it was.', status: 'live', publishedAt: '2026-12-28T10:00:00Z' },
      { slug: 'soon', title: 'Soon', principle: 'Not yet.', status: 'scheduled' },
    ],
  });
  assert.deepEqual(items.map((e) => [e.title, e.kind, e.pages.map((p) => p.url)]), [
    ['Add a case', 'new', ['/now/']],
    ['Publish later-one', 'behind', []],
    ['Later it was.', 'new', ['/later-one/']],
    ['Add a scheduled case', 'new', ['/guides/a/new/']],
  ]);
  assert.equal(items[3].url, 'https://github.com/AnimeshPandey/frontendcasebook/pull/600');
  assert.equal(items[1].url, 'https://github.com/AnimeshPandey/frontendcasebook/commit/bbb');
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
