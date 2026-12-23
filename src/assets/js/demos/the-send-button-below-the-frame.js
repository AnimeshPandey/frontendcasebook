import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const PAD = 16;
export const GAP = 12;
// Average character width and line height, in px, for each text style in the form.
const TEXT = { title: [9.8, 26], body: [7.4, 20], small: [6.8, 18] };
export const COPY = {
  title: 'Ask the support team',
  intro: 'Tell us what went wrong and leave an email address. Someone from the support team reads every message and replies within one working day, often sooner.',
  fields: [
    { label: 'Your name', box: 40, error: 'Enter your name, so we know what to call you.' },
    { label: 'Email address', box: 40, error: 'Enter an email address, like name@example.com, so we can reply.' },
    { label: 'What went wrong?', box: 88, error: 'Describe the problem in a sentence or two, so the right person picks it up.' },
  ],
  consent: 'We keep this conversation for 90 days so we can answer follow-up questions, then delete it. Your email address is used only to reply to you.',
  send: 44,
};
export const TEST_WIDTH = 480;
export const MAX_HEIGHT = 2000;
export const PROTOCOL = 'helpdesk-widget';

export const HOSTS = [
  { site: "A bike shop's contact page", width: 640 },
  { site: "A booking app's help panel", width: 400 },
  { site: "A school's parent portal, side column", width: 300 },
  { site: "A docs site's right-hand column", width: 272 },
  { site: "A recipe site's footer", width: 720 },
  { site: "A clinic's booking page on a phone", width: 343 },
  { site: "A games forum's sidebar", width: 336 },
  { site: "An accounting app's side drawer", width: 440 },
  { site: "A florist's shop on a tablet", width: 560 },
  { site: "A council's bin-day page", width: 320 },
  { site: "A furniture shop's checkout", width: 480 },
  { site: "A newsletter's archive page", width: 600 },
];

export function lines(text, width, kind = 'body') {
  const per = Math.max(1, Math.floor(width / TEXT[kind][0]));
  let count = 1;
  let used = 0;
  for (const word of text.split(' ')) {
    const need = used ? used + 1 + word.length : word.length;
    if (need <= per) used = need;
    else { count++; used = word.length; }
  }
  return count;
}

const block = (text, width, kind) => lines(text, width, kind) * TEXT[kind][1];

export function layout(width, errors = false) {
  const inner = width - 2 * PAD;
  let y = PAD + block(COPY.title, inner, 'title') + 4 + block(COPY.intro, inner, 'body') + GAP;
  for (const f of COPY.fields) y += block(f.label, inner, 'body') + 4 + f.box + (errors ? 4 + block(f.error, inner, 'small') : 0) + GAP;
  y += block(COPY.consent, inner, 'small') + GAP;
  const sendTop = y;
  return { height: sendTop + COPY.send + PAD, sendTop, sendBottom: sendTop + COPY.send };
}

export const FRAME_PX = layout(TEST_WIDTH).height;

export function place(width, mode, errors = false) {
  const form = layout(width, errors);
  const frame = mode === 'fixed' ? form.height : FRAME_PX;
  const cut = Math.max(0, Math.min(COPY.send, form.sendBottom - frame));
  return { ...form, frame, below: Math.max(0, form.height - frame), cut, hidden: form.sendTop >= frame };
}

export function tally(mode, errors = false) {
  const rows = HOSTS.map((h) => place(h.width, mode, errors));
  const frames = rows.map((r) => r.frame);
  return { cut: rows.filter((r) => r.cut).length, hidden: rows.filter((r) => r.hidden).length, total: rows.length, low: Math.min(...frames), high: Math.max(...frames) };
}

// The loader's check. A sandboxed srcdoc frame's origin is "null", so here only its window can identify it.
export function acceptResize(event, frameWindow) {
  if (event.source !== frameWindow) return null;
  const m = event.data;
  if (!m || typeof m !== 'object' || m.protocol !== PROTOCOL) return null;
  if (typeof m.version !== 'string' || m.version.split('.')[0] !== '1') return null;
  if (m.type !== 'resize' || !Number.isInteger(m.height) || m.height < 1 || m.height > MAX_HEIGHT) return null;
  return m.height;
}

const TOKENS = ['ink', 'ink-muted', 'border', 'critical', 'bg', 'accent', 'accent-contrast'];
const tokenCss = (el) => {
  const cs = getComputedStyle(el);
  return TOKENS.map((t) => `--casebook-${t}:${cs.getPropertyValue(`--casebook-${t}`).replace(/[<>{};"'\\]/g, '').trim() || 'currentColor'};`).join('');
};

export function frameDoc(errors, hostOrigin, tokens = '') {
  const field = (f, i) => {
    const tag = i === 2 ? `<textarea id="f${i}" aria-describedby="e${i}"></textarea>` : `<input id="f${i}" aria-describedby="e${i}"${i === 1 ? ' type="email"' : ''}>`;
    return `<div class="f"><label for="f${i}">${f.label}</label>${tag}<p class="err" id="e${i}"${errors ? '' : ' hidden'}>${f.error}</p></div>`;
  };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
:root{${tokens}}
html{background:var(--casebook-bg);color:var(--casebook-ink);font:14px/20px system-ui,sans-serif}
body{margin:0}main{padding:${PAD}px}
h1{font-size:18px;line-height:26px;margin:0 0 4px}p{margin:0 0 ${GAP}px}
label{display:block;margin-bottom:4px}.f{margin-bottom:${GAP}px}
input,textarea{display:block;box-sizing:border-box;width:100%;height:40px;margin:0;padding:0 8px;font:inherit;color:inherit;background:transparent;border:1px solid var(--casebook-border);border-radius:6px}
textarea{height:88px;padding:8px;resize:none}
.err{margin:4px 0 0;font-size:13px;line-height:18px;color:var(--casebook-critical)}
.small{font-size:13px;line-height:18px;color:var(--casebook-ink-muted)}
button{display:block;height:${COPY.send}px;padding:0 20px;font:inherit;font-weight:700;border:0;border-radius:8px;background:var(--casebook-accent);color:var(--casebook-accent-contrast)}
</style></head><body><main>
<h1>${COPY.title}</h1><p>${COPY.intro}</p>${COPY.fields.map(field).join('')}<p class="small">${COPY.consent}</p>
<button type="button">Send</button></main>
<script>
const HOST = ${JSON.stringify(hostOrigin).replace(/</g, '\\u003c')};
const send = document.querySelector('button');
new ResizeObserver(([entry]) => {
  const sendBottom = Math.ceil(send.getBoundingClientRect().bottom + scrollY);
  parent.postMessage({ protocol: '${PROTOCOL}', version: '1.0', type: 'resize', height: Math.ceil(entry.borderBoxSize[0].blockSize), sendBottom }, HOST);
}).observe(document.querySelector('main'));
send.addEventListener('click', () => {
  document.querySelectorAll('input, textarea').forEach((el, i) => { document.getElementById('e' + i).hidden = el.value.trim() !== ''; });
});
<\/script></body></html>`;
}

const S = 0.25;
const COL = 22;
const STEP = 26;
const swatch = (shape) => `<svg width="14" height="10" viewBox="0 0 14 10" aria-hidden="true" focusable="false">${shape}</svg> `;
const LEGEND = [
  ['the frame', '<rect x="0.5" y="0.5" width="13" height="9" fill="none" stroke="currentColor" class="dk-ink"></rect>'],
  ['the form inside it', '<rect width="14" height="10" fill="currentColor" fill-opacity=".25" class="dk-muted"></rect>'],
  ['below the frame\'s edge', '<rect width="14" height="10" fill="currentColor" fill-opacity=".5" class="dk-bad"></rect>'],
  ['the Send button', '<rect y="3" width="14" height="4" fill="currentColor" class="dk-ok"></rect>'],
];

function chart(rows) {
  const top = Math.max(...rows.map((r) => Math.max(r.frame, r.height))) * S;
  const h = Math.ceil(top + 16);
  const cols = rows.map((r, i) => {
    const x = i * STEP + 2;
    const seen = Math.min(r.height, r.frame) * S;
    const over = r.below ? `<rect x="${x}" y="${(r.frame * S).toFixed(1)}" width="${COL}" height="${(r.below * S).toFixed(1)}" fill="currentColor" fill-opacity=".5" class="dk-bad"></rect>` : '';
    return `<rect x="${x}" y="0" width="${COL}" height="${seen.toFixed(1)}" fill="currentColor" fill-opacity=".25" class="dk-muted"></rect>${over}
      <rect x="${x + 3}" y="${(r.sendTop * S).toFixed(1)}" width="${COL - 6}" height="${(COPY.send * S).toFixed(1)}" fill="currentColor" class="${r.cut ? 'dk-bad' : 'dk-ok'}"></rect>
      <rect x="${x}" y="0.5" width="${COL}" height="${(r.frame * S - 0.5).toFixed(1)}" fill="none" stroke="currentColor" class="dk-ink"></rect>
      <text x="${x + COL / 2}" y="${h - 3}" text-anchor="middle" font-size="10" fill="currentColor" class="dk-muted">${i + 1}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${HOSTS.length * STEP} ${h}" height="${h}" preserveAspectRatio="xMinYMin meet" class="dk-block dk-w-full" aria-hidden="true" focusable="false">${cols}</svg>`;
}

function setup(vp, mode, ui) {
  const fixed = mode === 'fixed';
  ui.ac?.abort();
  ui.ac = new AbortController();
  ui.live = null;
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Twelve made-up sites embed the same support form in an iframe, each in a column of its own width. ${fixed
      ? 'Inside the frame, a ResizeObserver watches the form and posts its height to the loader script on the host page, which checks the message and sets the frame to that height.'
      : `The loader script gives every frame the same height, ${FRAME_PX} px: the height of the form on the vendor's own ${TEST_WIDTH} px test page.`}</p>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Load the widget on 12 sites', 'data-run', true)}${btn('Show the error messages', `data-errors aria-pressed="${ui.errors}"`)}</div>
    <div data-out role="status" class="dk-mt-10 dk-fs-13 dk-lh-15"></div>
    <p class="dk-m-t12 dk-fs-13 dk-fw-700">This page, in a real frame</p>
    <p class="dk-m-t4 dk-fs-12 dk-muted dk-lh-15">The same form in a sandboxed iframe built from srcdoc, as wide as this box. Its origin is "null", so the loader here checks the window each message came from, then the protocol and version. A real loader also checks event.origin.</p>
    <div class="dk-mt-6 dk-border dk-r-8 dk-overflow-hidden"><iframe class="dk-block dk-w-full dk-border-0" sandbox="allow-scripts" title="Support form widget" data-frame></iframe></div>
    <p class="dk-m-t6 dk-fs-12 dk-lh-15 dk-break" data-live></p>
    <div data-sites class="dk-mt-12"></div>`;

  const $ = (sel) => vp.querySelector(sel);
  const frame = $('[data-frame]');
  const errorsBtn = $('[data-errors]');
  frame.style.height = `${FRAME_PX}px`;

  const liveText = () => {
    const l = ui.live;
    if (!l) return "This page's frame: waiting for the frame to report its height.";
    const shown = parseFloat(frame.style.height);
    const top = l.sendBottom - COPY.send;
    if (fixed) return `This page's frame: the form reported ${l.height} px and the loader set the frame to ${shown} px, so all of the form shows.`;
    if (top >= shown) return `This page's frame: ${l.height} px of form in a ${shown} px frame. The Send button starts ${top - shown} px below the frame's edge, out of sight until someone scrolls inside the frame.`;
    if (l.sendBottom > shown) return `This page's frame: ${l.height} px of form in a ${shown} px frame. ${l.sendBottom - shown} of the Send button's ${COPY.send} px are below the frame's edge.`;
    return `This page's frame: ${l.height} px of form in a ${shown} px frame. At this width the Send button fits.`;
  };

  const summary = () => {
    const now = tally(mode, ui.errors);
    const other = tally(mode, !ui.errors);
    const when = (errors) => (errors ? 'with the error messages showing' : 'at load');
    if (fixed) {
      return `${status(`The Send button is cut off on 0 of ${now.total} sites ${when(ui.errors)}.`, 'ok')} Each frame is as tall as its form reported: ${now.low} to ${now.high} px ${when(ui.errors)}, ${other.low} to ${other.high} px ${when(!ui.errors)}. ${liveText()}`;
    }
    const head = `The Send button is cut off on ${now.cut} of ${now.total} sites ${when(ui.errors)}, and hidden completely on ${now.hidden}.`;
    return `${status(head, now.cut ? 'bad' : 'ok')} ${ui.errors ? 'At load' : 'With the error messages showing'}: cut off on ${other.cut}, hidden on ${other.hidden}. A column narrower than the ${TEST_WIDTH} px test page wraps more lines, and error messages add more. ${liveText()}`;
  };

  const drawSites = () => {
    const rows = HOSTS.map((h) => place(h.width, mode, ui.errors));
    const verdict = (r) => (!r.cut ? status('visible', 'ok') : status(r.hidden ? 'hidden' : `${r.cut} of ${COPY.send} px cut off`, 'bad'));
    $('[data-sites]').innerHTML = `
      ${chart(rows)}
      <p class="dk-flex dk-wrap dk-gap-8 dk-items-center dk-m-t4 dk-fs-12 dk-muted">${LEGEND.map(([label, shape]) => `<span>${swatch(shape)}${label}</span>`).join('')}</p>
      <details class="dk-mt-8 dk-fs-13 dk-lh-15"><summary class="dk-pointer dk-fw-600">The 12 sites</summary>
      <ol class="dk-m-t6 dk-p-0 dk-list-none">${rows.map((r, i) => `<li class="dk-p-4-0 dk-border-t dk-break">${i + 1}. ${HOSTS[i].site}, ${HOSTS[i].width} px column: ${r.height} px of form, ${r.frame} px frame. Send button ${verdict(r)}.</li>`).join('')}</ol></details>`;
  };

  const run = () => {
    ui.loaded = true;
    drawSites();
    $('[data-out]').innerHTML = summary();
  };

  const loadFrame = () => {
    ui.live = null;
    $('[data-live]').textContent = liveText();
    frame.srcdoc = frameDoc(ui.errors, location.origin, tokenCss(vp));
  };

  window.addEventListener('message', (event) => {
    const height = acceptResize(event, frame.contentWindow);
    if (height === null || !Number.isFinite(event.data.sendBottom)) return;
    ui.live = { height, sendBottom: event.data.sendBottom };
    if (fixed) frame.style.height = `${height}px`;
    $('[data-live]').textContent = liveText();
    if (ui.loaded) $('[data-out]').innerHTML = summary();
  }, { signal: ui.ac.signal });
  document.addEventListener('themechange', loadFrame, { signal: ui.ac.signal });

  $('[data-run]').addEventListener('click', run);
  errorsBtn.addEventListener('click', () => {
    ui.errors = !ui.errors;
    errorsBtn.setAttribute('aria-pressed', String(ui.errors));
    loadFrame();
    run();
  });

  loadFrame();
  if (ui.loaded) run();
}

export function initDemo(root) {
  const ui = { errors: false, loaded: false, ac: null, live: null };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
