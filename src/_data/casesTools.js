const map = require('../../lib/tool-cases.json');
const signatures = require('../../lib/log-signatures.json');
const tools = require('./tools.json');

// Reverse of the tool maps: for each case, the tools whose findings link to it.
const byCase = {};
const add = (slug, tool) => { if (tools[tool]) (byCase[slug] ||= new Set()).add(tool); };
for (const [tool, rules] of Object.entries(map)) Object.values(rules).forEach((slug) => add(slug, tool));
Object.values(map.axe || {}).forEach((slug) => add(slug, 'lighthouse'));
signatures.forEach((s) => add(s.slug, 'logs'));

module.exports = Object.fromEntries(Object.entries(byCase).map(([slug, set]) => [slug, [...set].map((t) => ({ title: tools[t].title, url: `/tools/${tools[t].slug}/`, practice: t === 'predict' }))]));
