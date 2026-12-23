const manifest = require('./manifest.json');
const map = require('../../lib/tool-cases.json');

const live = new Map(manifest.cases.filter((c) => c.status === 'live').map((c) => [c.slug, c.title]));
const resolve = (m) => Object.fromEntries(Object.entries(m).filter(([, slug]) => live.has(slug)).map(([id, slug]) => [id, { title: live.get(slug), url: `/${slug}/` }]));

// Lighthouse's accessibility audits are axe rules under the same ids.
module.exports = {
  lighthouse: resolve({ ...map.axe, ...map.lighthouse }),
  axe: resolve(map.axe),
  titles: Object.fromEntries(live),
};
