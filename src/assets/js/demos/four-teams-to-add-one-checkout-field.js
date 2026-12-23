import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const DOMAINS = [
  { name: 'checkout', share: 0.25 },
  { name: 'search', share: 0.2 },
  { name: 'catalog', share: 0.2 },
  { name: 'account', share: 0.15 },
  { name: 'analytics', share: 0.1 },
  { name: 'content', share: 0.1 },
];
export const LAYERS = ['components', 'state', 'pages', 'api'];
export const SHARED = ['design-system', 'http-client', 'router', 'i18n'];
export const MODULES = [...DOMAINS.flatMap((d) => LAYERS.map((l) => `${d.name}/${l}`)), ...SHARED];
export const N = 2000;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
  };
}

// The book's synthetic pull-request log, seed 86, ported line for line.
export function history(rng, n) {
  return Array.from({ length: n }, () => {
    let x = rng.next();
    const domain = DOMAINS.find((d) => (x -= d.share) < 0) ?? DOMAINS[DOMAINS.length - 1];
    const count = 1 + (rng.next() < 0.6 ? 1 : 0) + (rng.next() < 0.3 ? 1 : 0);
    const picked = new Set();
    while (picked.size < count) picked.add(`${domain.name}/${LAYERS[rng.int(0, 3)]}`);
    if (rng.next() < 0.12) picked.add(`${DOMAINS[rng.int(0, DOMAINS.length - 1)].name}/${LAYERS[rng.int(0, 3)]}`);
    if (rng.next() < 0.15) picked.add(SHARED[rng.int(0, SHARED.length - 1)]);
    return { modules: [...picked].sort() };
  });
}

export const PRS = history(mulberry32(86), N);

export const BY_LAYER = `# Owners by layer
components/ @acme/ui-components
/src/design-system/ @acme/ui-components
state/ @acme/state-data
/src/http-client/ @acme/state-data
pages/ @acme/pages-routing
/src/router/ @acme/pages-routing
/src/i18n/ @acme/pages-routing
api/ @acme/api-clients`;

export function coChange(prs) {
  const count = new Map();
  const pair = new Map();
  for (const p of prs) {
    for (const m of p.modules) count.set(m, (count.get(m) ?? 0) + 1);
    for (let i = 0; i < p.modules.length; i++)
      for (let j = i + 1; j < p.modules.length; j++) {
        const k = `${p.modules[i]}|${p.modules[j]}`;
        pair.set(k, (pair.get(k) ?? 0) + 1);
      }
  }
  return (a, b) => {
    const both = pair.get(a < b ? `${a}|${b}` : `${b}|${a}`) ?? 0;
    return both / ((count.get(a) ?? 0) + (count.get(b) ?? 0) - both || 1);
  };
}

export function cluster(prs, modules, threshold) {
  const sim = coChange(prs);
  let groups = modules.map((m) => [m]);
  for (;;) {
    let best = { i: -1, j: -1, s: threshold };
    for (let i = 0; i < groups.length; i++)
      for (let j = i + 1; j < groups.length; j++) {
        let total = 0;
        for (const a of groups[i]) for (const b of groups[j]) total += sim(a, b);
        const s = total / (groups[i].length * groups[j].length);
        if (s > best.s) best = { i, j, s };
      }
    if (best.i < 0) return groups.map((g) => [...g].sort()).sort((a, b) => a[0].localeCompare(b[0]));
    groups[best.i] = [...groups[best.i], ...groups[best.j]];
    groups = groups.filter((_, k) => k !== best.j);
  }
}

const area = (m) => m.split('/')[0];

export function fromClusters(groups) {
  const lines = [];
  for (const g of groups.filter((x) => x.length > 1)) {
    const team = `@acme/${area(g[0])}`;
    const whole = g.length === LAYERS.length && g.every((m) => area(m) === area(g[0]));
    if (whole) lines.push(`/src/${area(g[0])}/ ${team}`);
    else for (const m of g) lines.push(`/src/${m}/ ${team}`);
  }
  for (const [m] of groups.filter((x) => x.length === 1)) lines.push(`/src/${m}/ @acme/platform`);
  return ['# Owners by product area, from what changes together', ...lines].join('\n');
}

export function parse(text) {
  return text.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => {
    const [pattern, ...owners] = l.split(/\s+/);
    return { pattern, owners };
  });
}

// Only the pattern shapes used here: *, /anchored/dir/ and dir/ at any depth.
export function matches(pattern, path) {
  if (pattern === '*') return true;
  if (pattern.startsWith('/')) return `/${path}`.startsWith(pattern);
  return `/${path}`.includes(`/${pattern}`);
}

export function ownersOf(path, rules) {
  let hit = null;
  for (const r of rules) if (matches(r.pattern, path)) hit = r;
  return hit ? hit.owners : [];
}

const fileOf = (m) => `src/${m}/index.ts`;

export const viaReleases = (prs) => prs.map((p) => {
  const product = p.modules.filter((m) => !SHARED.includes(m));
  return { modules: product.length ? product : p.modules };
});

export function route(prs, text) {
  const rules = parse(text);
  const teams = prs.map((p) => new Set(p.modules.flatMap((m) => ownersOf(fileOf(m), rules))));
  const sizes = teams.map((t) => t.size);
  const perTeam = {};
  for (const t of teams) for (const name of t) perTeam[name] = (perTeam[name] ?? 0) + 1;
  return {
    crossing: sizes.filter((s) => s >= 2).length,
    meanTeams: sizes.reduce((a, b) => a + b, 0) / prs.length,
    // The book's illustrative wait: 1 day, plus 1.5 days per extra team.
    leadDays: sizes.reduce((a, s) => a + 1 + 1.5 * (Math.max(s, 1) - 1), 0) / prs.length,
    perTeam,
    unowned: MODULES.filter((m) => !ownersOf(fileOf(m), rules).length),
  };
}

export const GIFT = ['src/checkout/components/GiftMessage.tsx', 'src/checkout/state/giftMessage.ts', 'src/checkout/pages/Review.tsx', 'src/checkout/api/order.ts'];

export function run(mode) {
  const file = mode === 'fixed' ? fromClusters(cluster(PRS, MODULES, 0.08)) : BY_LAYER;
  const rules = parse(file);
  const gift = [...new Set(GIFT.flatMap((f) => ownersOf(f, rules)))];
  return {
    file,
    gift,
    giftDays: 1 + 1.5 * (gift.length - 1),
    inPlace: route(PRS, file),
    released: mode === 'fixed' ? route(viaReleases(PRS), file) : null,
  };
}

const pct = (n) => `${Math.round((n / N) * 100)}%`;
const fmt = (n) => n.toLocaleString('en-US');
const days = (d) => `${d.toFixed(2)} days`;
const MUTED = 'dk-fs-12 dk-muted';

function summary(r, fixed) {
  const a = r.inPlace;
  const head = `${fmt(a.crossing)} of ${fmt(N)} pull requests (${pct(a.crossing)}) wait for 2 or more teams to approve.`;
  if (!fixed) return `${status(head, 'bad')} ${a.meanTeams.toFixed(2)} teams each, ${days(a.leadDays)} on average.`;
  const b = r.released;
  return `${status(head, 'ok')} ${a.meanTeams.toFixed(2)} teams each, ${days(a.leadDays)} on average. With shared modules shipped as versioned releases: ${fmt(b.crossing)} (${pct(b.crossing)}), ${days(b.leadDays)}.`;
}

function detail(r, fixed) {
  const teams = Object.entries(r.inPlace.perTeam).sort((x, y) => y[1] - x[1]);
  const owned = r.inPlace.unowned.length
    ? status(`${r.inPlace.unowned.length} module folders have no owner: ${r.inPlace.unowned.join(', ')}.`, 'warn')
    : `Every one of the ${MODULES.length} module folders matches a line.`;
  return `
    <p class="dk-m-t8"><strong>The gift-message change</strong> (${GIFT.length} files in src/checkout/) asks for ${r.gift.length === 1 ? 'one team' : `${r.gift.length} teams`}: ${r.gift.join(', ')}. Modelled wait: ${r.giftDays} ${r.giftDays === 1 ? 'day' : 'days'}.</p>
    <p class="dk-m-t8 dk-fw-700">Pull requests each team must approve${fixed ? ', with shared modules edited in place' : ''}</p>
    <ul class="dk-list-none dk-m-0 dk-p-0">${teams.map(([t, n]) => `<li class="dk-p-4-0 dk-border-t dk-break dk-tabular">${t}: ${fmt(n)} (${pct(n)})</li>`).join('')}</ul>
    <p class="dk-m-t8 ${MUTED}">${owned} ${fixed ? 'The file above was written from the clusters the demo found in the same history.' : ''}</p>`;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const file = run(mode).file;
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">${fmt(N)} pull requests over ${MODULES.length} module folders: 6 product areas with 4 layers each, and 4 shared modules. ${fixed
      ? 'Each product area has one team, and a platform team owns the shared modules.'
      : 'Each layer has one team, across every product area.'} Every file is matched against this CODEOWNERS file, and the last matching line wins.</p>
    <div class="dk-mt-8">${btn('Route the pull requests', 'data-run')}</div>
    <pre class="dk-mt-8 dk-p-8 dk-border dk-r-6 dk-bg-surface-2 dk-mono dk-fs-12 dk-pre-wrap dk-break">${file}</pre>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15">
      <p role="status" data-status class="dk-m-0"></p>
      <div data-detail></div>
    </div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = run(mode);
    vp.querySelector('[data-status]').innerHTML = summary(r, fixed);
    vp.querySelector('[data-detail]').innerHTML = detail(r, fixed);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
