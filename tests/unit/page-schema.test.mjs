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
