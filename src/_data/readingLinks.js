// The posts, tools and challenges that belong with a case or a guide, from reading.json.
// Titles come from the pages themselves. Keys: a case slug, or a guide's "area/slug".
const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const reading = require('./reading.json');
const challenges = require('./challengeList.js');
const tools = require('./tools.json');

const titleOf = (url) => {
  const [, kind, slug] = url.split('/');
  if (kind === 'challenges') return challenges.find((c) => c.slug === slug).title;
  if (kind === 'tools') return tools[slug]?.title || matter.read(path.join(__dirname, `../tools/${slug}.njk`)).data.title;
  return matter(fs.readFileSync(path.join(__dirname, `../writing/${slug}/index.md`), 'utf8')).data.title;
};
const KIND = { writing: 'post', tools: 'tool', challenges: 'challenge' };

const byCase = {};
const byGuide = {};
for (const [url, { cases = [], guides = [] }] of Object.entries(reading)) {
  const link = { url, title: titleOf(url), kind: KIND[url.split('/')[1]] };
  for (const slug of cases) (byCase[slug] ||= []).push(link);
  for (const key of guides) (byGuide[key] ||= []).push(link);
}

const postsByCase = Object.fromEntries(Object.entries(byCase).map(([slug, links]) => [slug, links.filter((l) => l.kind === 'post')]));

module.exports = { byCase, byGuide, postsByCase };
