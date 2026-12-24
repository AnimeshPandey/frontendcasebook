import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const POSTBOX = 'https://id.postbox.example';
export const QUICKID = 'https://quickid.example';
// Which provider runs which email domain, so its word on an address counts.
export const AUTHORITY = { 'postbox.example': [POSTBOX] };
export const PROVIDER = { [POSTBOX]: 'Postbox', [QUICKID]: 'QuickID' };

export const ACCOUNTS = [
  { id: 'hilde', label: "Hilde's account", email: 'hilde@postbox.example', links: [] },
  { id: 'fiona', label: "Fiona's account", email: 'fiona@postbox.example', links: [{ iss: POSTBOX, sub: 'pb-4471' }] },
  { id: 'gustav', label: "Gustav's account", email: 'gustav@postbox.example', links: [] },
  { id: 'old', label: 'an account from 2019', email: 'concerts88@postbox.example', links: [] },
];

// owner: whose account this person really holds. canProve: can sign in the old way.
export const SIGN_INS = [
  { who: 'Fiona, back with Postbox after changing her address there', owner: 'fiona', canProve: true, token: { iss: POSTBOX, sub: 'pb-4471', email: 'fiona.w@postbox.example', email_verified: true } },
  { who: "An attacker who typed Hilde's address into QuickID", owner: null, canProve: false, token: { iss: QUICKID, sub: 'q-913', email: 'hilde@postbox.example', email_verified: false } },
  { who: 'Hilde, first time, with Postbox', owner: 'hilde', canProve: true, token: { iss: POSTBOX, sub: 'pb-5120', email: 'hilde@postbox.example', email_verified: true } },
  { who: 'Gustav, first time, with QuickID, which checked his address with a code', owner: 'gustav', canProve: false, givesUp: true, token: { iss: QUICKID, sub: 'q-207', email: ' Gustav@postbox.example', email_verified: true } },
  { who: 'A stranger who was given a closed Postbox address', owner: null, canProve: false, token: { iss: POSTBOX, sub: 'pb-9033', email: 'concerts88@postbox.example', email_verified: true } },
];

const norm = (e) => (e || '').trim().toLowerCase();
const byEmail = (accounts, email) => accounts.find((a) => norm(a.email) === norm(email));

export function linkByEmail(token, accounts) {
  const match = token.email && byEmail(accounts, token.email);
  return match ? { action: 'link', account: match.id } : { action: 'create' };
}

export function linkAction(token, accounts, authority = AUTHORITY) {
  const known = accounts.find((a) => a.links.some((l) => l.iss === token.iss && l.sub === token.sub));
  if (known) return { action: 'sign in', account: known.id };
  const match = token.email && byEmail(accounts, token.email);
  if (!match) return { action: 'create' };
  const domain = norm(token.email).split('@')[1];
  const vouched = token.email_verified === true && (authority[domain] || []).includes(token.iss);
  return { action: vouched ? 'link' : 'prove ownership', account: match.id };
}

// Where the person ends up after the site's decision.
export function settle(s, d) {
  if (d.action === 'create') return { lands: 'new', asked: false };
  if (d.action !== 'prove ownership') return { lands: d.account, asked: false };
  if (s.canProve) return { lands: d.account, asked: true };
  return { lands: s.owner ? 'new' : 'stopped', asked: true };
}

export function runFive(fixed) {
  const rows = SIGN_INS.map((s) => {
    const d = fixed ? linkAction(s.token, ACCOUNTS) : linkByEmail(s.token, ACCOUNTS);
    const r = settle(s, d);
    const takeover = r.lands !== 'new' && r.lands !== 'stopped' && r.lands !== s.owner;
    const stranded = Boolean(s.owner) && r.lands === 'new';
    return { s, d, ...r, takeover, stranded };
  });
  const n = (f) => rows.filter(f).length;
  return { rows, takeovers: n((r) => r.takeover), stranded: n((r) => r.stranded), asked: n((r) => r.asked) };
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The book's model: owners and attackers whose first federated sign-in matches an account's email.
export function claims(rng, legit, attackers) {
  const out = [];
  for (let i = 0; i < legit; i++) out.push({ attacker: false, verified: rng() < 0.93, trusted: rng() < 0.9, drops: rng() < 0.1 });
  for (let i = 0; i < attackers; i++) {
    const r = rng();
    out.push({ attacker: true, verified: r < 0.18, trusted: r < 0.03, drops: false });
  }
  return out;
}

export const RULES = [
  { id: 'email', how: 'link when the email matches' },
  { id: 'verified', how: 'link when any provider says email_verified' },
  { id: 'trusted', how: "link when the domain's own provider verified it, else ask" },
  { id: 'prove', how: 'always ask the person to sign in the old way first' },
];

export function linkPolicy(cs, id) {
  let takeovers = 0;
  let prompts = 0;
  let duplicates = 0;
  for (const c of cs) {
    const auto = id === 'email' || (id === 'verified' && c.verified) || (id === 'trusted' && c.verified && c.trusted);
    if (auto) {
      if (c.attacker) takeovers++;
      continue;
    }
    if (c.attacker) continue;
    prompts++;
    if (c.drops) duplicates++;
  }
  return { takeovers, prompts, duplicates };
}

export const OWNERS = 20000;
export const ATTACKERS = 100;
export function runModel() {
  const cs = claims(mulberry32(1392), OWNERS, ATTACKERS);
  return Object.fromEntries(RULES.map((r) => [r.id, linkPolicy(cs, r.id)]));
}

const fmt = (n) => n.toLocaleString('en-US');
const nameOf = (id) => (ACCOUNTS.find((a) => a.id === id) || {}).label;
const host = (iss) => iss.replace('https://', '');

function line(r) {
  const t = r.s.token;
  const claim = `iss ${host(t.iss)}, sub ${t.sub}, email ${t.email.trim()}, email_verified ${t.email_verified}`;
  let what;
  if (r.d.action === 'sign in') what = `known iss and sub: signed in to ${nameOf(r.d.account)}`;
  else if (r.d.action === 'link') what = `email matches ${nameOf(r.d.account)}: linked and signed in`;
  else if (r.d.action === 'create') what = 'no account has this email: a new, empty account';
  else if (r.lands === 'stopped') what = `asked for the password of ${nameOf(r.d.account)}, and couldn't give it`;
  else if (r.lands === 'new') what = 'asked for the old password, had forgotten it, and made a second account';
  else what = `signed in with the password once, then linked`;
  const verdict = r.takeover ? status('account taken', 'bad') : r.stranded ? status(r.asked ? 'second account' : 'locked out of the old account', r.asked ? 'warn' : 'bad') : status('right account', 'ok');
  return `<li class="dk-p-6-0 dk-border-t dk-break">${r.s.who}: ${verdict}<span class="dk-block dk-fs-12 dk-muted">${what}</span><span class="dk-block dk-fs-12 dk-faint dk-mono">${claim}</span></li>`;
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">A concert hall's ticket site has password accounts and two "Sign in with" buttons, Postbox and QuickID. Postbox runs the postbox.example addresses. QuickID takes any address it is given. ${fixed
      ? 'The server finds people by iss and sub. On a first sign-in it links by email only when the domain\'s own provider says the address is verified, and asks everyone else for their password once.'
      : 'The server finds people by the email in the token, and links a first sign-in to whichever account has that email.'}</p>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn('Sign in five people', 'data-run', true)}${btn(`Run ${fmt(OWNERS + ATTACKERS)} first sign-ins`, 'data-model')}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <ul class="dk-list-none dk-m-t4 dk-p-0 dk-fs-13 dk-lh-15" data-list></ul>
    <ul class="dk-list-none dk-m-t4 dk-p-0 dk-fs-13 dk-lh-15" data-model-out></ul>`;
  const out = vp.querySelector('[data-out]');
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const t = runFive(fixed);
    vp.querySelector('[data-list]').innerHTML = t.rows.map(line).join('');
    const head = status(`${t.takeovers} of 5 sign-ins took someone else's account.`, t.takeovers > 1 ? 'bad' : 'warn');
    out.innerHTML = fixed
      ? `${head} ${t.asked} people were asked for a password, and ${t.stranded} gave up and made a second account. ${t.rows.filter((r) => r.takeover).map((r) => `${r.s.who} still got in, because ${PROVIDER[r.s.token.iss]} runs that address and vouched for it.`).join(' ')}`
      : `${head} ${t.stranded} owner landed in a new, empty account. Nobody was asked for a password.`;
  });
  vp.querySelector('[data-model]').addEventListener('click', () => {
    const m = runModel();
    const pick = fixed ? m.trusted : m.email;
    const rows = fixed ? ['trusted', 'verified', 'prove'] : ['email'];
    vp.querySelector('[data-model-out]').innerHTML = rows.map((id) => {
      const r = m[id];
      const how = RULES.find((x) => x.id === id).how;
      return `<li class="dk-p-6-0 dk-border-t dk-break">${id === rows[0] ? '<strong>This rule:</strong> ' : 'Compare: '}${how}: ${r.takeovers} of ${ATTACKERS} attackers in, ${fmt(r.prompts)} owners asked, ${fmt(r.duplicates)} second accounts</li>`;
    }).join('');
    out.innerHTML = `${status(`${pick.takeovers} of ${ATTACKERS} attackers took an account.`, fixed ? 'warn' : 'bad')} ${fixed
      ? `${fmt(OWNERS - pick.prompts)} of ${fmt(OWNERS)} owners were linked without a question, ${fmt(pick.prompts)} were asked, and ${fmt(pick.duplicates)} of those gave up and made a second account.`
      : `None of the ${fmt(OWNERS)} owners was asked anything.`}`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
