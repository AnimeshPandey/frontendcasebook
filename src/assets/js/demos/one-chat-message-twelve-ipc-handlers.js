import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// Model ported from book chapter 104, desktop-shells-and-long-lived-clients.ts (v3.1.0).
export const HANDLERS = [
  { channel: 'open-external', capability: 'shell', neededByUi: true },
  { channel: 'save-download', capability: 'files', neededByUi: true },
  { channel: 'read-file', capability: 'files', neededByUi: false },
  { channel: 'spawn-helper', capability: 'shell', neededByUi: false },
  { channel: 'auth-token', capability: 'secrets', neededByUi: false },
  { channel: 'fetch-proxy', capability: 'network', neededByUi: true },
  { channel: 'show-notification', capability: 'ui', neededByUi: true },
  { channel: 'set-badge', capability: 'ui', neededByUi: true },
  { channel: 'get-version', capability: 'ui', neededByUi: true },
  { channel: 'store-get', capability: 'ui', neededByUi: true },
  { channel: 'store-set', capability: 'ui', neededByUi: true },
  { channel: 'open-devtools', capability: 'ui', neededByUi: false },
];

export const GOALS = {
  'run a program': ['spawn-helper', 'open-external'],
  'read a file': ['read-file'],
  'write a file': ['save-download'],
  'steal the session token': ['auth-token'],
  'reach the internal network': ['fetch-proxy'],
};

export const SHELLS = ['Node.js in the page', 'context isolation, preload exposes ipcRenderer', 'one preload function per channel the UI needs', 'the same, handlers validate arguments and sender'];

export function exposure(how) {
  const callable = how === SHELLS[0] || how === SHELLS[1] ? HANDLERS.map((h) => h.channel) : HANDLERS.filter((h) => h.neededByUi).map((h) => h.channel);
  const dangerous = callable.filter((c) => HANDLERS.find((h) => h.channel === c).capability !== 'ui');
  const goals = how === SHELLS[0] ? Object.keys(GOALS) : how === SHELLS[3] ? [] : Object.keys(GOALS).filter((g) => GOALS[g].some((c) => callable.includes(c)));
  return { callable, dangerous, goals };
}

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

export function payloads(rng, n) {
  const goals = Object.keys(GOALS);
  return Array.from({ length: n }, () => goals[Math.floor(rng.next() * goals.length)]);
}

export const PAYLOADS = payloads(mulberry32(104), 200);

export const APP = 'https://app.chat.example';
export const DOWNLOADS = '/Users/joon/Downloads';
export const HOSTS = ['files.chat.example'];
export const FRAMES = {
  app: { label: "The app's page, from a message", origin: APP },
  away: { label: 'A page the window was sent to', origin: 'https://attacker.example' },
};

export const ATTACK = {
  'spawn-helper': ['sh', '-c', '…'],
  'open-external': ['file:///System/Applications/Calculator.app'],
  'read-file': ['~/.ssh/id_ed25519'],
  'save-download': ['../.bashrc', '…'],
  'auth-token': [],
  'fetch-proxy': ['http://10.0.0.8/admin'],
};
const DID = {
  'spawn-helper': 'it started a shell',
  'open-external': 'it opened Calculator',
  'read-file': 'it sent back the private SSH key',
  'save-download': 'it overwrote .bashrc in the home folder',
  'auth-token': 'it sent back the session token',
  'fetch-proxy': 'it sent back an admin page from the office network',
};

export const APP_CALLS = [
  ['open-external', 'https://help.chat.example/shortcuts'],
  ['save-download', 'Q3 plan.pdf', '…'],
  ['fetch-proxy', 'https://files.chat.example/preview/8812'],
  ['show-notification', 'Lunch at 1?'],
  ['set-badge', 3],
  ['get-version'],
  ['store-get', 'drafts'],
  ['store-set', 'theme', 'dark'],
];

const parse = (u) => { try { return new URL(u); } catch { return null; } };

export function resolveIn(dir, name) {
  const parts = name.startsWith('/') ? [''] : dir.split('/');
  for (const p of name.split(/[\\/]/)) {
    if (p === '..') { if (parts.length > 1) parts.pop(); } else if (p && p !== '.') parts.push(p);
  }
  return parts.join('/');
}

// Each returns '' when the argument is allowed, or the reason it is refused.
export const CHECKS = {
  'open-external': (u) => { const p = parse(u)?.protocol; return p === 'https:' ? '' : `${p ? `a ${p} link` : 'not a URL'}, and it opens only https: links`; },
  'save-download': (name) => (resolveIn(DOWNLOADS, name).startsWith(`${DOWNLOADS}/`) ? '' : `the name resolves to ${resolveIn(DOWNLOADS, name)}, outside Downloads`),
  'fetch-proxy': (u) => { const x = parse(u); return x && x.protocol === 'https:' && HOSTS.includes(x.hostname) ? '' : `${x ? `${x.protocol}//${x.host}` : 'not a URL'}, and it fetches only https: from ${HOSTS.join(', ')}`; },
};

export function call(how, channel, args, origin = APP) {
  if (!exposure(how).callable.includes(channel)) return { ok: false, by: 'preload' };
  if (how !== SHELLS[3]) return { ok: true };
  if (origin !== APP) return { ok: false, by: 'sender' };
  const why = CHECKS[channel] ? CHECKS[channel](...args) : '';
  return why ? { ok: false, by: 'check', why } : { ok: true };
}

export function attack(how, goal, origin = APP) {
  const { callable } = exposure(how);
  const channel = GOALS[goal].find((c) => callable.includes(c)) || GOALS[goal][0];
  return { channel, args: ATTACK[channel], ...call(how, channel, ATTACK[channel], origin) };
}

export function run(how, origin = APP, list = PAYLOADS) {
  const rows = Object.keys(GOALS).map((goal) => ({ goal, n: list.filter((g) => g === goal).length, ...attack(how, goal, origin) }));
  const sum = (f) => rows.filter(f).reduce((a, g) => a + g.n, 0);
  return {
    rows,
    total: list.length,
    reached: sum((g) => g.ok),
    by: { preload: sum((g) => g.by === 'preload'), sender: sum((g) => g.by === 'sender'), check: sum((g) => g.by === 'check') },
    answered: APP_CALLS.filter(([c, ...a]) => call(how, c, a, origin).ok).length,
    callable: exposure(how).callable,
    dangerous: exposure(how).dangerous,
  };
}

const camel = (c) => c.replace(/-(\w)/g, (_, x) => x.toUpperCase());
const lit = (x) => (typeof x === 'string' ? `'${x}'` : String(x));
export function code(how, channel, args) {
  return how === SHELLS[1] ? `desktop.invoke(${[channel, ...args].map(lit).join(', ')})` : `desktop.${camel(channel)}(${args.map(lit).join(', ')})`;
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export function headline(mode, where) {
  const r = run(mode === 'fixed' ? SHELLS[3] : SHELLS[1], FRAMES[where].origin);
  const app = where === 'app'
    ? `and the app's own ${APP_CALLS.length} calls still worked`
    : `and the page got answers to ${r.answered} of ${APP_CALLS.length} calls copied from the app's own code`;
  return { tone: r.reached ? 'bad' : 'ok', text: `${r.reached} of ${r.total} payloads reached their goal, ${app}.` };
}

function row(how, g) {
  const result = g.ok
    ? status(`Reached ${g.n} of ${g.n}: ${DID[g.channel]}.`, 'bad')
    : status(`Stopped ${g.n} of ${g.n}: ${g.by === 'preload' ? `the preload has no ${camel(g.channel)} function` : g.by === 'sender' ? `the handler saw that ${FRAMES.away.origin} sent it, and refused` : g.why}.`, 'ok');
  return `<li class="dk-p-6-0 dk-border-t dk-fw-400"><span class="dk-fw-700">${cap(g.goal)}</span>, ${g.n} payloads<code class="dk-block dk-mono dk-fs-12 dk-break dk-mt-4">${code(how, g.channel, g.args)}</code><span class="dk-block dk-mt-4">${result}</span></li>`;
}

function report(mode, where) {
  const how = mode === 'fixed' ? SHELLS[3] : SHELLS[1];
  const r = run(how, FRAMES[where].origin);
  const h = headline(mode, where);
  const away = where === 'away';
  const appLine = away
    ? (r.answered ? `Replaying the app's own ${APP_CALLS.length} calls, the page got ${r.answered} answers, saved drafts and a private file preview among them.` : `Replaying the app's own ${APP_CALLS.length} calls got ${r.answered} answers: they look like the app's, and only the sender check refuses them.`)
    : `The app's own ${APP_CALLS.length} calls, such as opening a help link and saving Q3 plan.pdf: ${r.answered} of ${APP_CALLS.length} worked.`;
  const layers = mode === 'fixed'
    ? `Stopped by the preload, which has no function for that channel: ${r.by.preload}. By the sender check: ${r.by.sender}. By the argument checks: ${r.by.check}. With the narrow preload and no checks in the handlers, ${run(SHELLS[2], FRAMES[where].origin).reached} would have reached their goal.`
    : "Every payload went through invoke, the same function the app's own code calls, so nothing in the app looked unusual.";
  return `
    <p class="dk-m-0">${status(h.text, h.tone)}</p>
    <p class="dk-m-t6 dk-fw-400">The script could call ${r.callable.length} of ${HANDLERS.length} handlers in the main process, ${r.dangerous.length} of them able to touch files, programs, the network or secrets.</p>
    <ul class="dk-list-none dk-m-t8 dk-p-0 dk-fw-400">${r.rows.map((g) => row(how, g)).join('')}</ul>
    <p class="dk-m-t8 dk-fw-400">${appLine}</p>
    <p class="dk-m-t6 dk-fs-12 dk-fw-400 dk-muted">${layers}</p>`;
}

function setup(vp, mode, ui) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">A message's link preview lets a script run in the chat app, 200 times, each after one of five goals. ${fixed
      ? 'The preload exposes one function for each of the 8 channels the UI uses. Every handler checks that the app sent the message, and the three that can reach files, programs or the network check their arguments.'
      : 'The preload exposes one function, <code>invoke(channel, ...args)</code>, which passes any channel name to <code>ipcRenderer.invoke</code>.'}</p>
    <label class="dk-block dk-m-t8 dk-fs-13 dk-fw-700" for="ocm-where">Where the script runs</label>
    <select id="ocm-where" data-where class="dk-block dk-w-full dk-border-box dk-mt-4 dk-p-6-8 dk-r-6 dk-border dk-bg dk-ink dk-font-inherit">
      ${Object.entries(FRAMES).map(([k, f]) => `<option value="${k}"${k === ui.where ? ' selected' : ''}>${f.label}</option>`).join('')}
    </select>
    <div class="dk-mt-8">${btn('Run 200 injected payloads', 'data-run', true)}</div>
    <div data-out role="status" class="dk-mt-10 dk-fs-13 dk-lh-15"></div>`;
  const out = vp.querySelector('[data-out]');
  const show = () => { ui.ran = true; out.innerHTML = report(mode, ui.where); };
  vp.querySelector('[data-where]').addEventListener('change', (e) => { ui.where = e.target.value; if (ui.ran) show(); });
  vp.querySelector('[data-run]').addEventListener('click', show);
  if (ui.ran) show();
}

export function initDemo(root) {
  const ui = { where: 'app', ran: false };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
