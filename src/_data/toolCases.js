const manifest = require('./manifest.json');
const map = require('../../lib/tool-cases.json');
const signatures = require('../../lib/log-signatures.json');
const symptoms = require('./symptoms.json');
const messages = require('../../lib/error-messages.json');

const live = new Map(manifest.cases.filter((c) => c.status === 'live').map((c) => [c.slug, c.title]));
const link = (slug) => ({ title: live.get(slug), url: `/${slug}/` });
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
  headers: resolve(map.headers),
  bundle: resolve(map.bundle),
  trace: resolve(map.trace),
  images: resolve(map.images),
  fonts: resolve(map.fonts),
  pseudo: resolve(map.pseudo),
  state: resolve(map.state),
  convert: resolve(map.convert),
  sanitize: resolve(map.sanitize),
  review: require('../../lib/review-faults.json').filter((f) => live.has(f.slug)).map((f) => ({ ...f, ...link(f.slug) })),
  spot: require('../../lib/spot.json').filter((p) => live.has(p.slug)).map((p) => ({ ...p, ...link(p.slug) })),
  errors: {
    groups: messages.filter((g) => live.has(g.slug)).map((g) => ({ ...g, ...link(g.slug) })),
    symptoms: Object.entries(symptoms).filter(([slug]) => live.has(slug)).flatMap(([slug, list]) => list.filter((s) => s.source).map((s) => ({ slug, text: s.text, source: s.source, ...link(slug) }))),
    signatures: signatures.filter((s) => live.has(s.slug)).map((s) => ({ ...s, ...link(s.slug) })),
  },
  titles: Object.fromEntries(live),
};
