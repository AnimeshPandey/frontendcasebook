import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

export const CODE = '730614';
export const MAILBOX = [
  { from: 'bank', text: 'Your sign-in code: 730614' },
  { from: 'sam', text: 'Lunch on Friday?' },
  { from: 'shop', text: 'Your order has shipped' },
];
export const PUBLIC_PATHS = ['/avatars/'];

export function search(mailbox, q) {
  const [, from = '', text = ''] = q.match(/^from:(\S+)\s*(.*)$/) || [];
  return mailbox.filter((m) => m.from === from && m.text.includes(text)).length;
}

export function allowRequest(req, publicPaths = PUBLIC_PATHS) {
  if (!req.site) return { allow: true, reason: 'no Fetch Metadata headers' };
  if (['same-origin', 'same-site', 'none'].includes(req.site)) return { allow: true, reason: `${req.site}, so not cross-site` };
  if (req.mode === 'navigate' && req.method === 'GET' && !['object', 'embed'].includes(req.dest)) return { allow: true, reason: `a GET navigation into ${req.dest === 'document' ? 'a tab' : `an ${req.dest}`}` };
  if (publicPaths.some((p) => req.path.startsWith(p))) return { allow: true, reason: `${req.path} is on the public list` };
  return { allow: false, reason: 'cross-site and not a GET navigation' };
}

export function respond(req, isolate) {
  if (isolate && !allowRequest(req).allow) return 403;
  if (req.path === '/api/search') return search(MAILBOX, req.q) ? 200 : 404;
  return 200;
}

// HTML spec: a classic script whose status isn't ok fires error.
export const scriptEvent = (code) => (code >= 200 && code < 300 ? 'load' : 'error');

export const probe = (q) => ({ site: 'cross-site', mode: 'no-cors', dest: 'script', method: 'GET', path: '/api/search', q });

export function attack(isolate, length = CODE.length) {
  let known = '';
  let probes = 0;
  const steps = [];
  while (known.length < length) {
    let hit = null;
    let tried = 0;
    for (let d = 0; d <= 9 && hit === null; d++) {
      tried++;
      if (scriptEvent(respond(probe(`from:bank code: ${known}${d}`), isolate)) === 'load') hit = String(d);
    }
    probes += tried;
    steps.push({ tried, hit });
    if (hit === null) break;
    known += hit;
  }
  return { known, probes, steps };
}

export const LEGIT = [
  { who: "The app's own search box", req: { site: 'same-origin', mode: 'cors', dest: 'empty', method: 'GET', path: '/api/search', q: 'from:sam' } },
  { who: 'A link to the inbox from a chat app', req: { site: 'cross-site', mode: 'navigate', dest: 'document', method: 'GET', path: '/inbox' } },
  { who: "The partner help desk's iframe", req: { site: 'cross-site', mode: 'navigate', dest: 'iframe', method: 'GET', path: '/widget' } },
  { who: 'A mail client loading an avatar', req: { site: 'cross-site', mode: 'no-cors', dest: 'image', method: 'GET', path: '/avatars/dana.png' } },
];

export function legit(isolate) {
  return LEGIT.map((l) => ({ who: l.who, status: respond(l.req, isolate), reason: isolate ? allowRequest(l.req).reason : 'no policy' }));
}

const MUTED = 'font-size:12px;color:var(--casebook-ink-muted);';
const PRE = 'margin:8px 0 0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere;font-family:var(--casebook-mono, monospace);';
const ROW = 'padding:6px 0;border-top:1px solid var(--casebook-border);';

const boxes = (known) => `<p style="margin:8px 0 0;display:flex;flex-wrap:wrap;gap:6px;" aria-hidden="true">${[...CODE].map((_, i) => `<span style="display:inline-block;min-width:2ch;padding:4px 8px;text-align:center;border:1px solid var(--casebook-border);border-radius:6px;font-family:var(--casebook-mono, monospace);">${known[i] ?? '?'}</span>`).join('')}</p>`;

function stepText({ tried, hit }, i) {
  if (hit === null) return `Digit ${i + 1}: 0 to 9 all fired error, so the quiz page gave up.`;
  const misses = tried === 1 ? '' : `${tried === 2 ? '0' : `0 to ${tried - 2}`} fired error, then `;
  return `Digit ${i + 1}: ${misses}${hit} fired load${tried === 1 ? ' at once' : ''}.`;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">Dana is signed in to mail.example in one tab. In another she opens quiz.example, which adds script tags pointing at the mail search, one guess at a time. Her session cookie is SameSite=None, so it goes with each one. ${fixed
      ? 'The mail server now checks Fetch Metadata first: a cross-site request that is not a GET navigation gets 403 before the search runs.'
      : 'The search answers 200 when a message matches and 404 when none does.'}</p>
    <pre style="${PRE}">GET /api/search?q=from:bank+code:+7
Sec-Fetch-Site: cross-site
Sec-Fetch-Mode: no-cors
Sec-Fetch-Dest: script
Cookie: session=… (SameSite=None)

Answer: ${fixed ? '403, before the search runs' : '200 if a message matches, 404 if none'}</pre>
    <button class="dk-btn dk-mt-8" type="button" data-run>Run the quiz page</button>
    <div data-out style="margin-top:8px;font-size:13px;line-height:1.5;">
      <p role="status" data-status style="margin:0;"></p>
      <div data-detail></div>
    </div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = attack(fixed);
    const l = legit(fixed);
    const working = l.filter((x) => x.status === 200).length;
    vp.querySelector('[data-status]').innerHTML = (r.known.length === CODE.length
      ? status(`The quiz page read the code ${r.known} in ${r.probes} probes.`, 'bad')
      : status(`The quiz page learned ${r.known.length} of ${CODE.length} digits in ${r.probes} probes.`, 'ok'))
      + ` ${working} of ${l.length} legitimate requests worked.`;
    vp.querySelector('[data-detail]').innerHTML = `
      ${boxes(r.known)}
      <ul style="list-style:none;margin:8px 0 0;padding:0;">${r.steps.map((s, i) => `<li style="${ROW}">${stepText(s, i)}</li>`).join('')}</ul>
      <p style="margin:8px 0 0;">${fixed
        ? 'Every guess got the same 403, so load or error says nothing about the mailbox.'
        : 'It never read a byte of any response. The load and error events were enough.'}</p>
      <p style="margin:12px 0 0;font-weight:700;">Legitimate requests to the same server</p>
      <ul style="list-style:none;margin:0;padding:0;">${l.map((x) => `<li style="${ROW}">${x.who}: <strong>${x.status}</strong><br><span style="${MUTED}">${x.reason}</span></li>`).join('')}</ul>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
