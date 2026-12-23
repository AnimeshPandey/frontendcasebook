const manifest = require('./manifest.json');
const map = require('../../lib/tool-cases.json');
const signatures = require('../../lib/log-signatures.json');
const symptoms = require('./symptoms.json');

const live = new Map(manifest.cases.filter((c) => c.status === 'live').map((c) => [c.slug, c.title]));
const resolve = (m) => Object.fromEntries(Object.entries(m).filter(([, slug]) => live.has(slug)).map(([id, slug]) => [id, { title: live.get(slug), url: `/${slug}/` }]));

// Lighthouse's accessibility audits are axe rules under the same ids.
module.exports = {
  lighthouse: resolve({ ...map.axe, ...map.lighthouse }),
  axe: resolve(map.axe),
  har: resolve(map.har),
  stacking: resolve(map.stacking),
  overflow: resolve(map.overflow),
  names: resolve(map.names),
  focus: resolve(map.focus),
  cascade: resolve(map.cascade),
  predict: resolve(map.predict),
  logs: {
    signatures: signatures.filter((s) => live.has(s.slug)),
    cases: resolve(Object.fromEntries(signatures.map((s) => [s.slug, s.slug]))),
    errorsPage: signatures.filter((s) => symptoms[s.slug]).map((s) => s.slug),
  },
  titles: Object.fromEntries(live),
};
