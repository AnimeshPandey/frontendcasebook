import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const USERS = 10000;
export const OWN_SCRIPTS = 6;
export const OWN_WINDOW_DAYS = 3;
export const APP = 'https://app.example.com';
export const MATCHES = ['https://app.example.com/*'];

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

// The book's extension users; reach() reads only sites, the other draws keep the seed in step.
export function extUsers(rng, n) {
  return Array.from({ length: n }, () => {
    const otherUses = Math.round(exp(rng, 10));
    return {
      sites: 20 + Math.round(exp(rng, 280)),
      ownUses: Math.round(exp(rng, 30)),
      otherUses,
      granted: 1 + Math.floor(rng.next() * 4),
      onGranted: Math.round(otherUses * (0.6 + 0.3 * rng.next())),
    };
  });
}

// Chances per user over a year; own: one of the app's third-party scripts is compromised while they visit.
export function reach(rng, n, us) {
  return Array.from({ length: n }, (_, i) => {
    const sites = us[i % us.length].sites;
    const any = (p) => 1 - Math.pow(1 - p, sites);
    const daily = 0.1 + rng.next() * 0.8;
    return {
      page: any(0.0002),
      frame: any(0.0005),
      script: any(0.0001),
      own: (1 - Math.pow(1 - 0.01, OWN_SCRIPTS)) * (1 - Math.pow(1 - daily, OWN_WINDOW_DAYS)),
      sensitive: Math.round(exp(rng, 12)),
    };
  });
}

export const SENDERS = [
  { id: 'page', who: 'A hostile page on another site', short: 'hostile pages', url: 'https://free-fonts.example/get', top: true },
  { id: 'frame', who: 'An ad frame inside a page on another site', short: 'ad frames', url: 'https://ads.example/slot', top: false },
  { id: 'script', who: 'A hostile script inside a page on another site', short: 'scripts on other sites', url: 'https://news.example/today', top: true },
  { id: 'own', who: "One of the app's own third-party scripts, such as analytics, tampered with for 3 days", short: "the app's own scripts", url: 'https://app.example.com/notes/42', top: true },
];

// counts: the senders the book's model adds up for each setup.
export const SETUPS = [
  { id: 'any', how: 'Act on every window message', counts: ['page', 'frame', 'script'] },
  { id: 'source', how: 'Only window messages where event.source === window', counts: ['page', 'script'] },
  { id: 'origins', how: 'externally_connectable limited to https://app.example.com', counts: ['own'] },
  { id: 'confirm', how: "Plus a confirm in the extension's own window before it reads a tab", counts: [] },
];
export const BROKEN = SETUPS[2];
export const FIXED = SETUPS[3];

const either = (ps) => 1 - ps.reduce((q, p) => q * (1 - p), 1);
export const triggered = (r, setup) => either(setup.counts.map((k) => r[k]));

export function messages(rs, setup) {
  const hit = rs.reduce((s, r) => s + triggered(r, setup), 0);
  const prompts = setup.id === 'confirm' ? rs.reduce((s, r) => s + r.sensitive, 0) / rs.length : 0;
  return { hit: Math.round(hit), prompts: Math.round(prompts * 10) / 10 };
}

let year;
export function model() {
  year ??= reach(mulberry32(1372), USERS, extUsers(mulberry32(1371), USERS));
  return year;
}

export function listed(url) {
  const u = new URL(url);
  return MATCHES.some((p) => {
    const [, scheme, host] = p.match(/^(\w+):\/\/([^/]+)\//);
    return u.protocol === `${scheme}:` && u.host === host;
  });
}

export const REQUEST = { type: 'clip-tab', tabId: 7 };
const validRequest = (m) => m?.type === 'clip-tab' && Number.isInteger(m.tabId);

// Runs the setup's checks in order and stops at the first one that fails.
export function gate(setup, sender, allow = false) {
  const origin = new URL(sender.url).origin;
  const checks = [];
  if (setup.id === 'any' || setup.id === 'source') {
    checks.push({ what: 'The content script on that page hears the window message', pass: true });
    if (setup.id === 'source') checks.push({ what: 'event.source === window', pass: sender.top, no: "event.source is the frame's own window" });
  } else {
    checks.push({ what: `Chrome checks the page against ${MATCHES[0]}`, pass: listed(sender.url), no: `${sender.url} is not on the externally_connectable list` });
    checks.push({ what: `The service worker checks sender.origin, ${origin}`, pass: origin === APP, no: `${origin} is another site` });
  }
  checks.push({ what: 'The message has a known type and a whole-number tab id', pass: validRequest(REQUEST), no: 'the message is malformed' });
  if (setup.id === 'confirm') checks.push({ what: "The user presses Allow in the extension's own window", pass: allow, ask: true });
  const stop = checks.findIndex((c) => !c.pass);
  return { checks: stop === -1 ? checks : checks.slice(0, stop + 1), acted: stop === -1 };
}

export const n = (x) => x.toLocaleString('en-US');
const list = (items) =>
  `<ul class="dk-list-none dk-m-t10 dk-p-0">${items.map((x, i) => `<li class="dk-p-4-0 dk-border-t dk-break${i === items.length - 1 ? ' dk-border-b' : ''}">${x}</li>`).join('')}</ul>`;
const code = (s) => `<code class="dk-mono dk-break">${s.replace(/</g, '&lt;')}</code>`;
const NOTE = `<p class="dk-m-t8 dk-fs-12 dk-muted dk-break">The book's model: ${n(USERS)} users of the extension over a year. Each other site a user visits has a small chance of a hostile page, frame or script, and each of the app's ${OWN_SCRIPTS} third-party scripts has a 1% chance a year of serving hostile code for ${OWN_WINDOW_DAYS} days. Users ask for a tab 12 times a year on average. Fixed seeds, so the counts match the book.</p>`;
const LEFT_OUT = `<p class="dk-m-t8 dk-fs-12 dk-muted dk-break">The app's own third-party scripts pass the first two setups too. The book counts them only from the third, where they are the only senders left.</p>`;

const LABELS = {
  any: 'Act on every window message',
  source: `Only window messages where ${code('event.source === window')}`,
  origins: `${code('externally_connectable')} limited to ${APP}`,
  confirm: "Plus a confirm in the extension's own window before it reads a tab",
};

function senderRows(setup) {
  return list(SENDERS.map((s) => {
    const g = gate(setup, s);
    const last = g.checks.at(-1);
    if (g.acted) return `${s.who}: ${status('makes it act', 'bad')}`;
    if (last.ask) return `${s.who}: ${status('waits in the extension window, which the page cannot answer', 'ok')}`;
    return `${s.who}: ${status('turned away', 'ok')}<br><span class="dk-fs-12 dk-muted">${last.no}</span>`;
  }));
}

function compareRows(current) {
  return list(SETUPS.map((s) => {
    const r = messages(model(), s);
    const through = SENDERS.filter((x) => gate(s, x).acted).map((x) => x.short);
    const hit = status(`${n(r.hit)} of ${n(USERS)} users' extensions triggered`, r.hit ? 'bad' : 'ok');
    return `${LABELS[s.id]}${s === current ? ' (this version)' : ''}: ${hit}, ${n(r.prompts)} confirmations per user a year.<br><span class="dk-fs-12 dk-muted">Gets through without the user: ${through.length ? through.join(', ') : 'nobody'}</span>`;
  }));
}

function followOne(vp, setup) {
  const out = vp.querySelector('[data-out]');
  const box = vp.querySelector('[data-detail]');
  const g = gate(setup, SENDERS[3]);
  const steps = g.checks.filter((c) => !c.ask).map((c) => `${c.what}: ${status(c.pass ? 'passes' : 'fails', c.pass ? 'bad' : 'ok')}`);
  const first = `The tampered analytics script on ${SENDERS[3].url} calls ${code('chrome.runtime.sendMessage(EXTENSION_ID, ' + JSON.stringify(REQUEST) + ')')}, the same call the app makes for "Insert from a tab".`;
  if (setup !== FIXED) {
    out.innerHTML = status('The extension read the tab and sent its text to the page.', 'bad') + ' The analytics script read the reply.';
    box.innerHTML = list([first, ...steps, 'The extension reads tab 7, the user\'s webmail on mail.example.org, and replies with its text.']);
    return;
  }
  out.innerHTML = 'Every check the broken version made passes again. Now the extension opens its own window and waits.';
  box.innerHTML = list([first, ...steps,
    `The extension's window: "Notes wants to copy the text of your tab on mail.example.org into a note." The page cannot see this window or press its buttons. You are the user here.<div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn('Allow', 'data-allow')}${btn('Deny', 'data-deny')}</div>`]);
  const answer = (allow) => {
    out.innerHTML = gate(setup, SENDERS[3], allow).acted
      ? `${status('The tab\'s text went to the page, and the analytics script read it.', 'bad')} Nobody pressed "Insert from a tab", so the window has to say which tab and where it goes.`
      : `${status('Nothing was read.', 'ok')} The script gets ${code('{ ok: false }')} and the tab stays closed to it.`;
  };
  box.querySelector('[data-allow]').addEventListener('click', () => answer(true));
  box.querySelector('[data-deny]').addEventListener('click', () => answer(false));
}

function setup(vp, current) {
  const fixed = current === FIXED;
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15 dk-break">A notes app's extension copies text from other tabs into a note when the app asks. It takes requests only from pages on ${APP}, through ${code('externally_connectable')}. Those pages load ${OWN_SCRIPTS} third-party scripts, one of them for analytics. ${fixed
      ? 'Before it reads a tab, the extension now asks in a window of its own.'
      : 'It reads the tab as soon as a request passes its checks.'}</p>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn(`Run a year for ${n(USERS)} users`, 'data-run', true)}${btn('Follow the analytics script', 'data-one')}${btn('Compare all four setups', 'data-compare')}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15 dk-break" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const out = vp.querySelector('[data-out]');
  const box = vp.querySelector('[data-detail]');
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = messages(model(), current);
    out.innerHTML = `${status(`An expected ${n(r.hit)} of ${n(USERS)} users had a hostile page or script make their extension act without asking them.`, r.hit ? 'bad' : 'ok')} ${fixed
      ? `Each user saw ${n(r.prompts)} confirmations a year, for tabs they had asked for themselves.`
      : 'No user saw a confirmation.'}`;
    box.innerHTML = senderRows(current) + NOTE;
  });
  vp.querySelector('[data-one]').addEventListener('click', () => followOne(vp, current));
  vp.querySelector('[data-compare]').addEventListener('click', () => {
    out.innerHTML = `The same year and the same ${n(USERS)} users, run against each of the book's four setups.`;
    box.innerHTML = compareRows(current) + LEFT_OUT + NOTE;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, BROKEN),
    renderFixed: (vp) => setup(vp, FIXED),
  });
}
