import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const PEOPLE = 400;
export const BAD_FROM = 14;
export const BAD_TO = 18;
export const TOKEN_HOURS = 24;
const ACTIVE = 0.55;
const GAP = 8;
const QUIET = 0.05;
const SEED = 135;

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
  };
}

const exp = (rng, mean) => -Math.log(1 - rng.next()) * mean;

// One Wednesday, in hours. A quiet tab was closed before its first API call.
export function sessions(rng = mulberry32(SEED), n = PEOPLE) {
  return Array.from({ length: n }, (_, id) => {
    const tabs = [];
    if (rng.next() < ACTIVE) {
      for (let t = 7 + exp(rng, GAP / 2); t < 23; t += exp(rng, GAP)) {
        const quiet = rng.next() < QUIET;
        const r = rng.next();
        tabs.push({ start: t, stay: quiet ? 0 : exp(rng, r < 0.5 ? 0.5 : r < 0.8 ? 3 : 10), quiet });
      }
    }
    return { id: id + 1, tabs };
  });
}

const inWindow = (h) => h >= BAD_FROM && h < BAD_TO;
export const ranBadBuild = (tab) => inWindow(tab.start);
// A token when the tab starts, then a new one every hour it stays open.
export function tokenTimes(tab) {
  const out = [tab.start];
  for (let h = tab.start + 1; h < tab.start + tab.stay; h += 1) out.push(h);
  return out;
}
export const stolenTokens = (s) => s.tabs.filter(ranBadBuild).flatMap((t) => tokenTimes(t).filter(inWindow));

export const RULES = {
  none: () => false,
  build: (s) => s.tabs.some((t) => ranBadBuild(t) && !t.quiet),
  window: (s) => s.tabs.some((t) => tokenTimes(t).some(inWindow)),
  all: () => true,
};

export function revoke(list, rule) {
  const r = { people: list.length, stolen: 0, tokens: 0, usable: 0, signedOut: 0, needless: 0, missed: [], cells: [] };
  for (const s of list) {
    const taken = stolenTokens(s);
    const out = RULES[rule](s);
    if (taken.length) r.stolen++;
    r.tokens += taken.length;
    if (out) r.signedOut++;
    if (out && !taken.length) r.needless++;
    if (taken.length && !out) {
      r.usable++;
      r.missed.push({ id: s.id, at: Math.max(...taken) });
    }
    r.cells.push(taken.length ? (out ? 'revoked' : 'usable') : out ? 'needless' : 'untouched');
  }
  return r;
}

export const clock = (h) => {
  const m = Math.round(h * 60) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

const CELL = {
  usable: ['▲', 'dk-bad', 'stolen token still works'],
  revoked: ['■', 'dk-ok', 'stolen, session revoked'],
  needless: ['□', 'dk-warn', 'signed out, nothing stolen'],
  untouched: ['·', 'dk-faint', 'not touched'],
};

// The shapes differ, so the loader's colour marks would only clutter the grid.
function grid(cells) {
  const groups = [];
  for (let i = 0; i < cells.length; i += 10) groups.push(cells.slice(i, i + 10).map((c) => `<span class="${CELL[c][1]}">${CELL[c][0]}</span>`).join(''));
  const used = Object.keys(CELL).filter((c) => cells.includes(c));
  return `
    <p class="dk-m-t10 dk-mono dk-fs-13 dk-lh-15 dk-break" aria-hidden="true" data-no-mark>${groups.join(' ')}</p>
    <ul class="dk-list-none dk-m-t6 dk-p-0 dk-fs-12 dk-flex dk-wrap dk-gap-10" aria-hidden="true" data-no-mark>${used.map((c) => `<li><span class="${CELL[c][1]}">${CELL[c][0]}</span> ${CELL[c][2]}</li>`).join('')}</ul>`;
}

function details(rule, r, list) {
  if (rule === 'build') {
    const rows = r.missed.map((m) => `<li class="dk-p-4-0 dk-border-t">Session ${m.id} started the bad build at ${clock(m.at)} and was closed before its first API call. Its stolen token works until ${clock(m.at)} on Thursday.</li>`).join('');
    return `<ul class="dk-list-none dk-m-t8 dk-p-0">${rows}</ul>`;
  }
  const first = list.find((s) => !stolenTokens(s).length && RULES.window(s));
  const since = first ? first.tabs.find((t) => t.start < BAD_FROM && tokenTimes(t).some(inWindow)) : null;
  return `<p class="dk-m-t8">The ${r.needless} sessions signed out with nothing stolen each had a tab open on the old build since before ${clock(BAD_FROM)}, and it renewed its token inside the window${since ? `, such as session ${first.id}, open since ${clock(since.start)}` : ''}.</p>`;
}

function setup(vp, rule) {
  const fixed = rule === 'window';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">${PEOPLE} people are signed in. From ${clock(BAD_FROM)} to ${clock(BAD_TO)} every tab that starts runs the bad build, which sends each token the tab gets to another server. ${fixed
      ? 'The team asks the sign-in service which sessions it handed a token in that window, and revokes those.'
      : "The team asks the API which sessions sent the bad build's id with a request, and revokes those."}</p>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn('Revoke and count', 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const list = sessions();
    const r = revoke(list, rule);
    const none = revoke(list, 'none');
    const all = revoke(list, 'all');
    vp.querySelector('[data-out]').innerHTML = `${status(`${r.usable} of ${r.stolen} stolen sessions still work.`, r.usable ? 'bad' : 'ok')} Revoked ${r.signedOut} sessions, so ${r.signedOut} people sign in again${r.needless ? `, ${r.needless} of them with nothing stolen` : ''}. The other server received ${r.tokens} tokens.`;
    vp.querySelector('[data-detail]').innerHTML = `
      ${grid(r.cells)}
      ${details(rule, r, list)}
      <p class="dk-m-t8 dk-muted">Fixing the code alone leaves all ${none.usable} stolen sessions working. Revoking every session signs out all ${all.signedOut} people.</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'build'),
    renderFixed: (vp) => setup(vp, 'window'),
  });
}
