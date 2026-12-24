import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const VISITORS = 1000;
export const SEED = 760;
export const CAP_DAYS = 7;
export const REASK_DAYS = 180;
export const CAPPED_SHARE = 0.3;
export const YEAR_DAYS = 365;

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

// The book's choose(): 45% accept all, 35% reject, 10% analytics only, 10% ignore the banner.
export function grants(rng) {
  const r = rng.next();
  return r < 0.45 || (r >= 0.8 && r < 0.9);
}

// The book's returners(), same draws, so the counts match chapter 76.
export function returners(rng = mulberry32(SEED), count = VISITORS) {
  return Array.from({ length: count }, () => {
    const capped = rng.next() < CAPPED_SHARE;
    const granted = grants(rng);
    const mean = [3, 10, 30][Math.floor(rng.next() * 3)];
    const days = [];
    for (let d = 0; d < YEAR_DAYS; d += Math.max(1, Math.round(-Math.log(1 - rng.next()) * mean))) days.push(d);
    return { capped, granted, mean, days };
  });
}

export const STORES = {
  local: 'localStorage, with no expiry',
  script: 'a cookie the script writes with document.cookie, Max-Age 6 months',
  server: 'a cookie the server sets in its response, Max-Age 6 months',
};

// Every visit has a click or tap, so capped script storage survives while gaps stay under 7 days.
export function remember(r, kind) {
  let answered = -1;
  let last = -1;
  const banners = [];
  const stale = [];
  for (const d of r.days) {
    const wiped = r.capped && kind !== 'server' && d - last >= CAP_DAYS;
    const expired = kind !== 'local' && d - answered >= REASK_DAYS;
    if (answered < 0 || wiped || expired) {
      banners.push({ day: d, why: answered < 0 ? 'first' : wiped ? 'wiped' : 'expired' });
      answered = d;
    } else if (r.granted && d - answered >= REASK_DAYS) stale.push({ day: d, answered });
    last = d;
  }
  return { banners, stale };
}

const mean1 = (xs) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : 0);

export function year(kind, rs = returners()) {
  const runs = rs.map((r) => ({ r, ...remember(r, kind) }));
  const side = (capped) => runs.filter((x) => x.r.capped === capped);
  const staleIn = (xs) => xs.reduce((a, x) => a + x.stale.length, 0);
  return {
    visitors: rs.length,
    visits: rs.reduce((a, r) => a + r.days.length, 0),
    capped: side(true).length,
    cappedBanners: mean1(side(true).map((x) => x.banners.length)),
    otherBanners: mean1(side(false).map((x) => x.banners.length)),
    banners: runs.reduce((a, x) => a + x.banners.length, 0),
    stale: staleIn(runs),
    staleCapped: staleIn(side(true)),
    runs,
  };
}

export const n = (x) => x.toLocaleString('en-US');
const times = (x) => (x === 1 ? 'once' : `${n(x)} times`);
const WHY = { first: 'first visit', wiped: '7 days or more since the last visit, so the saved answer was deleted', expired: 'the answer was 6 months old' };

function visitor(y, capped, k) {
  const list = y.runs.filter((x) => x.r.capped === capped);
  const { r, banners, stale } = list[k % list.length];
  const count = (w) => banners.filter((b) => b.why === w).length;
  const whys = Object.keys(WHY).filter(count).map((w) => `${WHY[w]}: ${count(w)}`).join('; ');
  const ran = stale.length
    ? `${status(`Optional scripts ran on ${n(stale.length)} visits on an answer over 6 months old`, 'bad')}, days ${stale[0].day} to ${stale.at(-1).day}, all on the answer from day ${stale[0].answered}.`
    : `${status('No visit ran optional scripts on an answer over 6 months old.', 'ok')}${r.granted ? '' : ' This visitor said no, so none were running anyway.'}`;
  return `
    <p class="dk-m-t10 dk-fs-12 dk-muted">Visitor ${k % list.length + 1} of ${n(list.length)} in ${capped ? 'the capped browser' : 'other browsers'}</p>
    <ul class="dk-list-none dk-m-t4 dk-p-0">
      <li class="dk-p-4-0 dk-border-t">Comes back every ${r.mean} days on average: ${r.days.length} visits this year. ${r.granted ? 'Said yes to some optional scripts.' : 'Said no to optional scripts.'}</li>
      <li class="dk-p-4-0 dk-border-t">Saw the banner on ${n(banners.length)} of ${r.days.length} visits, on day${banners.length > 1 ? 's' : ''} <span class="dk-break">${banners.map((b) => b.day).join(', ')}</span>.</li>
      <li class="dk-p-4-0 dk-border-t">Why it asked: ${whys}.</li>
      <li class="dk-p-4-0 dk-border-t dk-border-b">${ran}</li>
    </ul>`;
}

function summary(y) {
  const same = y.cappedBanners === y.otherBanners;
  const head = same
    ? status(`${y.cappedBanners} banners a year in the capped browser, and ${y.otherBanners} in the others.`, 'ok')
    : status(`Visitors in the capped browser saw the banner ${times(y.cappedBanners)} a year on average.`, 'bad');
  const rest = same ? '' : ` In other browsers they saw it ${times(y.otherBanners)}.`;
  const stale = y.stale
    ? ` ${status(`Optional scripts ran on ${n(y.stale)} visits on an answer over 6 months old`, 'bad')}, because localStorage has no expiry and the first answer never went away.`
    : ' No visit ran optional scripts on an answer over 6 months old.';
  return `${head}${rest}${stale}`;
}

function table(y) {
  const row = (label, value, last = false) => `<li class="dk-flex dk-between dk-gap-8 dk-p-4-0 dk-border-t${last ? ' dk-border-b' : ''}"><span class="dk-flex-1 dk-min-w-0">${label}</span><strong class="dk-tabular">${value}</strong></li>`;
  return `<ul class="dk-list-none dk-m-t10 dk-p-0">
    ${row(`Banners a year, capped browser (${n(y.capped)} visitors)`, n(y.cappedBanners))}
    ${row(`Banners a year, other browsers (${n(y.visitors - y.capped)} visitors)`, n(y.otherBanners))}
    ${row(`Banners shown, out of ${n(y.visits)} visits`, n(y.banners))}
    ${row('Visits running optional scripts on an answer over 6 months old', n(y.stale), true)}
  </ul>`;
}

function setup(vp, fixed) {
  const base = year('server');
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">${n(base.visitors)} visitors come back to a shop over a year, ${n(base.visits)} visits in all. ${n(base.capped)} of them use a browser that, as Safari does, deletes storage written by script after ${CAP_DAYS} days with no click, tap or key press on the site. The shop asks again after 6 months.</p>
    ${fixed
      ? `<p class="dk-m-t8 dk-fs-13 dk-lh-15">When a visitor answers, the banner posts the choice to the shop's server, and the server sets the consent cookie in its response with a Max-Age of 6 months. No script on the page writes it.</p>`
      : `<fieldset class="dk-border-0 dk-p-0 dk-m-t8 dk-fs-13"><legend class="dk-p-0 dk-fw-600">The banner script stores the answer in</legend>
        ${['local', 'script'].map((k, i) => `<label class="dk-flex dk-items-center dk-gap-6 dk-mt-6 dk-pointer"><input type="radio" name="consent-store" value="${k}" class="dk-accent dk-flex-none"${i ? '' : ' checked'}> <span class="dk-flex-1 dk-min-w-0">${STORES[k]}</span></label>`).join('')}
      </fieldset>`}
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn('Run the year', 'data-run', true)}${btn('Next visitor in the capped browser', 'data-next="capped"')}${btn('Next visitor in another browser', 'data-next="other"')}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const out = vp.querySelector('[data-out]');
  const detail = vp.querySelector('[data-detail]');
  const kind = () => (fixed ? 'server' : vp.querySelector('input[name="consent-store"]:checked').value);
  const seen = { capped: -1, other: -1 };
  let follow = 'capped';
  let y = null;
  const play = () => {
    y = year(kind());
    out.innerHTML = summary(y);
    detail.innerHTML = table(y) + visitor(y, follow === 'capped', Math.max(0, seen[follow]));
  };
  vp.querySelector('[data-run]').addEventListener('click', () => {
    follow = 'capped';
    seen.capped = Math.max(0, seen.capped);
    play();
  });
  vp.querySelectorAll('[data-next]').forEach((b) => b.addEventListener('click', () => {
    follow = b.dataset.next;
    seen[follow] += 1;
    play();
  }));
  vp.querySelectorAll('input[name="consent-store"]').forEach((i) => i.addEventListener('change', () => y && play()));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
