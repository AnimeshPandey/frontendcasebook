const map = require('../../lib/tool-cases.json');
const signatures = require('../../lib/log-signatures.json');
const tools = require('./tools.json');
const { byCase: reading } = require('./readingLinks.js');

// Reverse of the tool maps: for each case, the tools whose findings link to it.
const byCase = {};
const add = (slug, tool) => { if (tools[tool]) (byCase[slug] ||= new Set()).add(tool); };
for (const [tool, rules] of Object.entries(map)) Object.values(rules).forEach((slug) => add(slug, tool));
Object.values(map.axe || {}).forEach((slug) => add(slug, 'lighthouse'));
signatures.forEach((s) => add(s.slug, 'logs'));

const out = Object.fromEntries(Object.entries(byCase).map(([slug, set]) => [slug, [...set].map((t) => ({ title: tools[t].title, url: `/tools/${tools[t].slug}/`, practice: t === 'predict' }))]));
// The tools and challenges that reading.json puts with a case join its list, once each.
for (const [slug, links] of Object.entries(reading)) {
  for (const { url, title, kind } of links) {
    if (kind === 'post' || (out[slug] || []).some((l) => l.url === url)) continue;
    (out[slug] ||= []).push({ title, url, practice: kind === 'challenge' });
  }
}

module.exports = out;
