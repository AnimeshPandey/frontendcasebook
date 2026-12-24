import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const RP_ID = 'example.com';
export const ORIGIN = 'https://example.com';
export const TAKEN_OVER = 'https://promo.example.com';
export const USERS = 10000;
export const SIGN_INS = 1000;
const [WWW, APP, SHOP] = ['https://www.example.com', 'https://app.example.com', 'https://shop.example.com'];
export const SIGN_IN_HOSTS = [
  { origin: ORIGIN, share: 0.45 },
  { origin: WWW, share: 0.2 },
  { origin: APP, share: 0.3 },
  { origin: SHOP, share: 0.05 },
];
export const ORIGIN_CHECKS = [
  { how: 'RP ID example.com, any https subdomain', rpId: RP_ID, allowed: 'any subdomain' },
  { how: 'RP ID example.com, exactly https://example.com', rpId: RP_ID, allowed: [ORIGIN] },
  { how: 'RP ID example.com, a list written before shop launched', rpId: RP_ID, allowed: [ORIGIN, WWW, APP] },
  { how: 'RP ID example.com, a list of every sign-in host', rpId: RP_ID, allowed: [ORIGIN, WWW, APP, SHOP] },
  { how: 'RP ID login.example.com, sign-in redirects there', rpId: 'login.example.com', allowed: ['https://login.example.com'] },
];
export const BROKEN = ORIGIN_CHECKS[0];
export const FIXED = ORIGIN_CHECKS[3];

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

// Stands in for SHA-256 and the signature: only whether values match matters here.
export function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}
const sign = (secret, rpIdHash, clientData, count) => hash(`${secret}|${rpIdHash}.${hash(clientData)}.${count}`);

export function rpIdAllowed(rpId, origin) {
  const host = new URL(origin).hostname;
  return host === rpId || host.endsWith(`.${rpId}`);
}

export function createAuthenticator(secret, credentialId, rpId) {
  let signCount = 0;
  return {
    get(requestRpId, challenge, pageOrigin) {
      if (!rpIdAllowed(requestRpId, pageOrigin) || requestRpId !== rpId) return null;
      const clientData = JSON.stringify({ type: 'webauthn.get', challenge, origin: pageOrigin });
      const rpIdHash = hash(rpId);
      signCount++;
      return { credentialId, clientData, rpIdHash, signCount, signature: sign(secret, rpIdHash, clientData, signCount) };
    },
  };
}

export const originOk = (check, origin) =>
  check.allowed === 'any subdomain' ? origin.startsWith('https://') && rpIdAllowed(check.rpId, origin) : check.allowed.includes(origin);

export function createServer(secret, check) {
  const issued = new Map();
  let n = 0;
  return {
    challenge(now) {
      const c = `challenge-${++n}`;
      issued.set(c, { at: now, used: false });
      return c;
    },
    problems(a, now) {
      const data = JSON.parse(a.clientData);
      const c = issued.get(data.challenge);
      const out = [];
      if (data.type !== 'webauthn.get') out.push('wrong type');
      if (!originOk(check, data.origin)) out.push('origin not accepted');
      if (a.rpIdHash !== hash(check.rpId)) out.push('wrong RP ID hash');
      if (sign(secret, a.rpIdHash, a.clientData, a.signCount) !== a.signature) out.push('bad signature');
      if (!c || c.used || now - c.at > 300) out.push('challenge unknown, used or expired');
      else if (!out.length) c.used = true;
      return out;
    },
    verify(a, now) {
      return this.problems(a, now).length === 0;
    },
  };
}

// Four draws per user, as in the book's campaign, so the counts match chapter 75.
export function campaign(rng, users) {
  let visited = 0;
  let approved = 0;
  for (let i = 0; i < users; i++) {
    const [visits, acts] = [rng.next(), rng.next(), rng.int(2, 45), rng.int(1, 30)];
    if (visits >= 0.12) continue;
    visited++;
    if (acts < 0.6) approved++;
  }
  return { visited, approved };
}

export function signInOrigins(rng, count) {
  return Array.from({ length: count }, () => {
    const r = rng.next();
    let acc = 0;
    return SIGN_IN_HOSTS.find((h) => r < (acc += h.share))?.origin ?? SHOP;
  });
}

const phishedSignIn = (i, check) => {
  const server = createServer(`secret-${i}`, check);
  const auth = createAuthenticator(`secret-${i}`, `cred-${i}`, check.rpId);
  const relayed = server.challenge(0);
  const a = auth.get(check.rpId, relayed, TAKEN_OVER) ?? auth.get(RP_ID, relayed, TAKEN_OVER);
  return { server, a };
};

export function subdomainPhish(approved, origins, check) {
  let accepted = 0;
  for (let i = 0; i < approved; i++) {
    const { server, a } = phishedSignIn(i, check);
    if (a && server.verify(a, 1)) accepted++;
  }
  const server = createServer('secret', check);
  const auth = createAuthenticator('secret', 'cred', check.rpId);
  const hosts = new Map(SIGN_IN_HOSTS.map((h) => [h.origin, { n: 0, refused: 0 }]));
  let refused = 0;
  let redirects = 0;
  origins.forEach((o, i) => {
    const page = rpIdAllowed(check.rpId, o) ? o : `https://${check.rpId}`;
    const h = hosts.get(o);
    h.n++;
    if (page !== o) redirects++;
    if (!server.verify(auth.get(check.rpId, server.challenge(i), page), i + 1)) {
      refused++;
      h.refused++;
    }
  });
  return { accepted, refused, redirects, hosts };
}

export function model(check) {
  const { visited, approved } = campaign(mulberry32(75), USERS);
  return { visited, approved, ...subdomainPhish(approved, signInOrigins(mulberry32(750), SIGN_INS), check) };
}

export function onePhished(check) {
  const { server, a } = phishedSignIn(0, check);
  const problems = server.problems(a, 1);
  return { clientData: a.clientData, challenge: JSON.parse(a.clientData).challenge, problems, ok: (p) => !problems.includes(p) };
}

export const n = (x) => x.toLocaleString('en-US');
const list = (items) =>
  `<ul class="dk-list-none dk-m-t10 dk-p-0">${items.map((x, i) => `<li class="dk-p-4-0 dk-border-t dk-break${i === items.length - 1 ? ' dk-border-b' : ''}">${x}</li>`).join('')}</ul>`;
const yes = (ok, text) => status(text, ok ? 'ok' : 'bad');

function hostRows(r) {
  const rows = [`${TAKEN_OVER}, taken over: ${n(r.approved)} phished sign-ins, ${yes(!r.accepted, `${n(r.accepted)} accepted`)}`];
  for (const [origin, h] of r.hosts) rows.push(`${origin}: ${n(h.n)} real sign-ins, ${h.refused ? status(`${n(h.refused)} refused`, 'warn') : status('0 refused', 'ok')}`);
  return list(rows);
}

function compareRows(current) {
  return list(ORIGIN_CHECKS.map((c) => {
    const r = model(c);
    const parts = [
      yes(!r.accepted, `${n(r.accepted)} of ${n(r.approved)} phished sign-ins accepted`),
      r.refused ? status(`${n(r.refused)} of ${n(SIGN_INS)} real ones refused`, 'warn') : `0 of ${n(SIGN_INS)} real ones refused`,
    ];
    if (r.redirects) parts.push(`${n(r.redirects)} redirected to login.example.com first`);
    return `${c.how}${c === current ? ' (this version)' : ''}: ${parts.join(', ')}`;
  }));
}

function setup(vp, check) {
  const fixed = check === FIXED;
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15 dk-break">A phishing email sends ${n(USERS)} people to ${TAKEN_OVER}, an old campaign subdomain whose DNS record still points at a deleted hosting account. An attacker claimed it. The same day, ${n(SIGN_INS)} real customers sign in on example.com, www, app and shop. ${fixed
      ? 'The server accepts four exact origins, taken from the deploy config: https://example.com, https://www.example.com, https://app.example.com and https://shop.example.com.'
      : 'The server accepts any https origin whose host ends in .example.com.'}</p>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn('Run the sign-ins', 'data-run', true)}${btn('Follow one phished sign-in', 'data-one')}${btn('Compare all five setups', 'data-compare')}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15 dk-break" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const out = vp.querySelector('[data-out]');
  const box = vp.querySelector('[data-detail]');
  const note = `<p class="dk-m-t8 dk-fs-12 dk-muted">The book's model: 12% of the ${n(USERS)} open the page and 60% of those approve the passkey prompt; real sign-ins come 45% from example.com, 20% from www, 30% from app and 5% from shop, drawn with a fixed seed. A short hash stands in for the signature.</p>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = model(check);
    out.innerHTML = `${yes(!r.accepted, `${n(r.accepted)} of ${n(r.approved)} phished sign-ins accepted.`)} ${n(r.visited)} people opened the promo page and ${n(r.approved)} approved the passkey prompt. ${n(r.refused)} of ${n(SIGN_INS)} real sign-ins refused.`;
    box.innerHTML = hostRows(r) + note;
  });
  vp.querySelector('[data-one]').addEventListener('click', () => {
    const s = onePhished(check);
    out.innerHTML = s.problems.length
      ? `${status(`Refused: ${s.problems.join(', ')}.`, 'ok')} Every other check passed.`
      : `${status('Signed in.', 'bad')} The attacker's page now holds a real session for this customer.`;
    const rpOk = s.ok('wrong RP ID hash');
    const sigOk = s.ok('bad signature');
    const chOk = s.ok('challenge unknown, used or expired');
    const orOk = s.ok('origin not accepted');
    box.innerHTML = list([
      `The page on ${TAKEN_OVER} asks the real server for a challenge and gets ${s.challenge}.`,
      `The browser compares the host with the RP ID: promo.example.com ends in .example.com, so ${status('it offers the example.com passkey', 'warn')}.`,
      `The passkey signs <code class="dk-mono dk-break">${s.clientData}</code>`,
      `The server checks the RP ID hash: ${yes(rpOk, rpOk ? 'matches example.com' : 'no match')}. The signature: ${yes(sigOk, sigOk ? 'valid' : 'invalid')}. The challenge: ${yes(chOk, chOk ? 'issued by this server, unused, under 5 minutes old' : 'unknown, used or expired')}.`,
      `The server checks the origin, ${TAKEN_OVER}: ${orOk ? status('accepted, it ends in .example.com', 'bad') : status('not on the list', 'ok')}.`,
    ]);
  });
  vp.querySelector('[data-compare]').addEventListener('click', () => {
    out.innerHTML = `The same ${n(USERS)} emails and ${n(SIGN_INS)} real sign-ins, run against each of the book's five setups.`;
    box.innerHTML = compareRows(check) + note;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, BROKEN),
    renderFixed: (vp) => setup(vp, FIXED),
  });
}
