const fs = require('fs');
const path = require('path');
const site = require('../src/_data/site.json');
const guideAreas = require('../src/_data/guideAreas.json');

const SECTIONS = { tools: 'Tools', book: 'The book', writing: 'Writing', kit: 'Architecture kit', designs: 'Designs', rounds: 'Design rounds', challenges: 'Challenges', drills: 'Drills', checks: 'How we know', guides: 'Guides', ...Object.fromEntries(guideAreas.map((a) => [a.id, a.title])) };
const author = { '@type': 'Person', '@id': site.author.id, name: site.author.name, description: site.author.description, url: site.author.home };
const publisher = { '@type': 'Organization', name: site.name, url: site.url, contactPoint: { '@type': 'ContactPoint', contactType: 'editorial', url: `${site.url}contact/` } };
const website = { '@type': 'WebSite', name: site.name, url: site.url };
const OG_DIR = path.join(__dirname, '..', 'public', 'brand', 'pages');

const pageKey = (url) => url.replace(/^\/|\/$/g, '').replace(/\//g, '-') || 'home';

// The page's own card, else its nearest section's (book/kit/x falls back to book-kit, then book).
const pageOg = (url = '') => {
  const parts = url.split('/').filter(Boolean);
  for (let n = parts.length; n > 0; n -= 1) {
    const key = pageKey(parts.slice(0, n).join('/'));
    if (fs.existsSync(path.join(OG_DIR, `${key}-og.png`))) return `${site.origin}/brand/pages/${key}-og.png`;
  }
  return '';
};

function breadcrumb(url, name) {
  const parts = url.split('/').filter(Boolean);
  const list = [{ name: site.shortName, item: site.url }];
  parts.slice(0, -1).forEach((seg, i) => list.push({ name: SECTIONS[seg] || seg, item: `${site.url}${parts.slice(0, i + 1).join('/')}/` }));
  if (parts.length) list.push({ name, item: `${site.url}${parts.join('/')}/` });
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map((c, i) => ({ '@type': 'ListItem', position: i + 1, ...c })) };
}

const itemList = (items) => ({ '@type': 'ItemList', numberOfItems: items.length, itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: it.url, ...(it.item && { item: it.item }) })) });

function listItems(list, data) {
  if (list === 'tools') return Object.values(data.tools || {}).map((t) => ({ name: t.title, url: `${site.url}tools/${t.slug}/` }));
  if (list === 'chapters') return (data.chapters || []).map((c) => ({ name: `${c.num}. ${c.title}`, url: `${site.url}book/${c.slug}/` }));
  if (list === 'opensource') {
    const os = data.opensource || {};
    const code = (p, repo, url, license) => ({ name: p.name, url, item: { '@type': 'SoftwareSourceCode', name: p.name, description: p.summary, codeRepository: repo, programmingLanguage: 'JavaScript', license, url } });
    return [
      ...(os.packages || []).map((p) => code(p, `${os.packagesRepo}${p.folder}`, `https://www.npmjs.com/package/${p.name}`, 'https://opensource.org/licenses/MIT')),
      ...(os.actions || []).map((p) => code(p, p.repo, `${site.url}open-source/#${p.id}`, 'https://opensource.org/licenses/MIT')),
      ...(os.plugins || []).map((p) => code(p, `${os.pluginsRepo}/tree/main/plugins/${p.name}`, `${site.url}open-source/#${p.id}`, p.license === 'MIT' ? 'https://opensource.org/licenses/MIT' : 'https://creativecommons.org/licenses/by/4.0/')),
    ];
  }
  if (list === 'posts') return (data.posts || []).map((p) => ({ name: p.data.title, url: `${site.url}${p.data.slug}/` }));
  if (list === 'drills') return (data.drills || []).map((d) => ({ name: d.data.title, url: `${site.origin}${d.url}` }));
  if (list === 'guides') return (data.guides || []).map((g) => ({ name: g.data.title, url: `${site.origin}${g.url}` }));
  return [];
}

// Visible facts only: no ratings, reviews or counts the page does not show.
function pageSchema(p, data = {}) {
  const base = { '@context': 'https://schema.org', name: p.name, description: p.description, url: p.url, image: p.image, inLanguage: 'en', isPartOf: website };
  const learning = { isAccessibleForFree: true, interactivityType: 'active', author, publisher };
  let main;
  if (p.schema === 'WebApplication') {
    main = { ...base, '@type': 'WebApplication', applicationCategory: 'DeveloperApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, author, publisher };
  } else if (p.schema === 'Quiz' || p.schema === 'LearningResource') {
    // Google's Quiz type needs Flashcard questions in the HTML; these pages draw theirs at run time.
    main = { ...base, '@type': 'LearningResource', learningResourceType: p.resourceType || p.schema, ...learning };
  } else if (p.schema === 'TechArticle') {
    main = { ...base, '@type': 'TechArticle', headline: p.name, author, publisher, isAccessibleForFree: true, ...(p.modified && { dateModified: new Date(p.modified).toISOString().slice(0, 10) }) };
  } else if (p.schema === 'DefinedTermSet') {
    main = { ...base, '@type': 'DefinedTermSet' };
  } else if (p.schema === 'CollectionPage') {
    const items = listItems(p.list, data);
    main = { ...base, '@type': 'CollectionPage', ...(items.length && { mainEntity: itemList(items) }) };
  } else {
    main = { ...base, '@type': p.schema || 'WebPage' };
  }
  return [main, breadcrumb(p.path, p.crumb || p.name)];
}

const LISTED = new Set(['/', '/about/', '/contact/', '/cases/', '/errors/', '/checked/', '/library/', '/whats-new/', '/glossary/', '/links/']);

// Every indexable page the sitemap does not already list by hand, so new pages need no sitemap edit.
// A guide carries the date its facts were last checked, a book chapter the date its text last
// changed. Other pages here have no date to give.
const checkedDay = (it) => {
  if (it.url.startsWith('/guides/') && it.data.checked) return new Date(it.data.checked).toISOString().slice(0, 10);
  return (it.url.startsWith('/book/') && it.data.ch?.updated) || '';
};
const sitemapExtras = (all, caseSlugs = []) => {
  const cases = new Set(caseSlugs.map((c) => `/${c.slug || c}/`));
  const seen = new Set();
  return all.filter((it) => {
    const u = it.url;
    if (!u || !u.endsWith('/') || it.data.noindex || LISTED.has(u) || cases.has(u) || u.startsWith('/writing/') || seen.has(u)) return false;
    seen.add(u);
    return true;
  }).map((it) => ({ url: it.url, priority: it.url.split('/').length > 4 ? '0.5' : '0.7', lastmod: checkedDay(it) })).sort((a, b) => a.url.localeCompare(b.url));
};

module.exports = { pageSchema, pageOg, pageKey, breadcrumb, sitemapExtras };
