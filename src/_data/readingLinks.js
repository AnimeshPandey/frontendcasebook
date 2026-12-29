// The posts, tools, challenges and drills that belong with a case or a guide, from reading.json.
// Titles come from the pages themselves. Keys: a case slug, or a guide's "area/slug".
const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const reading = require('./reading.json');
const challenges = require('./challengeList.js');
const tools = require('./tools.json');
const cases = new Map(require('./manifest.json').cases.map((c) => [c.slug, c]));

const front = (file) => matter(fs.readFileSync(path.join(__dirname, '..', file), 'utf8')).data;

const titleOf = (url) => {
  const [, kind, slug] = url.split('/');
  if (kind === 'challenges') return challenges.find((c) => c.slug === slug).title;
  if (kind === 'tools') return tools[slug]?.title || matter.read(path.join(__dirname, `../tools/${slug}.njk`)).data.title;
  return front(`${kind}/${slug}/index.md`).title;
};
const KIND = { writing: 'post', tools: 'tool', challenges: 'challenge', drills: 'drill' };

const byCase = {};
const byGuide = {};
for (const [url, { cases = [], guides = [] }] of Object.entries(reading)) {
  const link = { url, title: titleOf(url), kind: KIND[url.split('/')[1]] };
  for (const slug of cases) (byCase[slug] ||= []).push(link);
  for (const key of guides) (byGuide[key] ||= []).push(link);
}

const ofKind = (kind) => Object.fromEntries(Object.entries(byCase).map(([slug, links]) => [slug, links.filter((l) => l.kind === kind)]));

/* The other direction: where a post or a drill sends its reader. A scheduled case joins on its publish date. */
const postsByCase = ofKind('post');

const byPage = Object.fromEntries(Object.entries(reading).map(([url, { cases: slugs = [], guides = [] }]) => {
  const live = slugs.map((s) => cases.get(s)).filter((c) => c && c.status === 'live');
  return [url, {
    slugs: live.map((c) => c.slug),
    cases: live.map((c) => ({ url: `/${c.slug}/`, title: c.title })),
    guides: guides.map((key) => ({ url: `/guides/${key}/`, title: front(`guides/${key}.md`).title })),
  }];
}));

module.exports = { byCase, byGuide, byPage, postsByCase, drillsByCase: ofKind('drill') };
