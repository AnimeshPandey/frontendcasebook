import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { pageSchema, breadcrumb, sitemapExtras, pageKey } = createRequire(import.meta.url)('../../lib/page-schema.js');
const ORIGIN = 'https://frontendcasebook.com/';

test('breadcrumb names each parent section and links the page itself', () => {
  const items = breadcrumb('/book/kit/adr-pagination/', 'Pagination ADR').itemListElement;
  assert.deepEqual(items.map((i) => [i.position, i.name, i.item]), [
    [1, 'Casebook', ORIGIN],
    [2, 'The book', `${ORIGIN}book/`],
    [3, 'Architecture kit', `${ORIGIN}book/kit/`],
    [4, 'Pagination ADR', `${ORIGIN}book/kit/adr-pagination/`],
  ]);
  assert.equal(breadcrumb('/', 'Home').itemListElement.length, 1);
});

test('a tool is a free WebApplication with no invented ratings', () => {
  const [app, crumbs] = pageSchema({ schema: 'WebApplication', name: 'HAR doctor', description: 'd', url: `${ORIGIN}tools/har/`, path: '/tools/har/' });
  assert.equal(app['@type'], 'WebApplication');
  assert.equal(app.offers.price, '0');
  assert.equal(app.isAccessibleForFree, true);
  assert.ok(!('aggregateRating' in app) && !('review' in app));
  assert.equal(crumbs.itemListElement[1].name, 'Tools');
});

test('a quiz page without questions in its HTML is a LearningResource, not a Google Quiz', () => {
  const [quiz] = pageSchema({ schema: 'Quiz', name: 'Quiz builder', path: '/quiz/' });
  assert.equal(quiz['@type'], 'LearningResource');
  assert.equal(quiz.learningResourceType, 'Quiz');
  assert.ok(!('hasPart' in quiz));
});

test('a hub lists its items; an unknown page falls back to WebPage', () => {
  const tools = { har: { slug: 'har', title: 'HAR doctor' }, axe: { slug: 'axe', title: 'axe results explainer' } };
  const [hub] = pageSchema({ schema: 'CollectionPage', list: 'tools', name: 'Tools', path: '/tools/' }, { tools });
  assert.equal(hub.mainEntity.numberOfItems, 2);
  assert.equal(hub.mainEntity.itemListElement[1].url, `${ORIGIN}tools/axe/`);
  assert.equal(pageSchema({ name: 'Links', path: '/links/' })[0]['@type'], 'WebPage');
});

test('sitemap extras skip noindex, hand-listed, case, writing and repeated pages', () => {
  const page = (url, data = {}) => ({ url, data });
  const urls = sitemapExtras([
    page('/tools/har/'), page('/tools/har/'), page('/interview/', { noindex: true }), page('/about/'),
    page('/hydration-two-trees/'), page('/writing/a-post/'), page('/feed.json'), page('/book/kit/x/'),
  ], [{ slug: 'hydration-two-trees' }]).map((u) => [u.url, u.priority]);
  assert.deepEqual(urls, [['/book/kit/x/', '0.5'], ['/tools/har/', '0.7']]);
  assert.equal(pageKey('/tools/har/'), 'tools-har');
});

test('the open source page lists each package and plugin as source code', () => {
  const opensource = { packagesRepo: 'https://github.com/o/r/tree/main/packages/', pluginsRepo: 'https://github.com/o/p', packages: [{ name: '@x/lint', summary: 's', folder: 'lint' }], actions: [{ id: 'act', name: 'o/act', summary: 's', repo: 'https://github.com/o/act' }], plugins: [{ id: 'cb', name: 'cb', summary: 's', license: 'CC BY 4.0' }] };
  const [hub] = pageSchema({ schema: 'CollectionPage', list: 'opensource', name: 'Open source', path: '/open-source/' }, { opensource });
  const items = hub.mainEntity.itemListElement.map((i) => i.item);
  assert.deepEqual(items.map((i) => [i['@type'], i.name, i.codeRepository]), [
    ['SoftwareSourceCode', '@x/lint', 'https://github.com/o/r/tree/main/packages/lint'],
    ['SoftwareSourceCode', 'o/act', 'https://github.com/o/act'],
    ['SoftwareSourceCode', 'cb', 'https://github.com/o/p/tree/main/plugins/cb'],
  ]);
  assert.equal(items[1].license, 'https://opensource.org/licenses/MIT');
  assert.equal(items[2].license, 'https://creativecommons.org/licenses/by/4.0/');
});

test('only a guide with a checked date and a dated book chapter get a lastmod', () => {
  const page = (url, data = {}) => ({ url, data });
  const urls = sitemapExtras([
    page('/guides/frontend/a-guide/', { checked: new Date('2026-12-28T00:00:00Z') }),
    page('/guides/frontend/no-date/'), page('/tools/har/', { checked: '2026-12-01' }),
    page('/book/01-a-chapter/', { ch: { updated: '2026-12-25' } }), page('/book/quiz/'),
  ]).map((u) => [u.url, u.lastmod]);
  assert.deepEqual(urls, [['/book/01-a-chapter/', '2026-12-25'], ['/book/quiz/', ''], ['/guides/frontend/a-guide/', '2026-12-28'], ['/guides/frontend/no-date/', ''], ['/tools/har/', '']]);
});
