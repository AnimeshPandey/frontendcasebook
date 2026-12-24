import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// Ported from book chapter 64 (v3.1.2): resolveEntry and instances.
export const SHAPES = {
  dual: { name: 'Dual build', exports: { import: './index.mjs', require: './index.cjs' }, wraps: {} },
  wrapper: { name: 'ESM wrapper over index.cjs', exports: { import: './wrapper.mjs', require: './index.cjs' }, wraps: { './wrapper.mjs': './index.cjs' } },
  esm: { name: 'ESM only, loaded by require(esm)', exports: { default: './index.mjs' }, wraps: {} },
};

export function resolve(map, condition) {
  for (const [key, file] of Object.entries(map)) if (key === condition || key === 'default') return { key, file };
  throw new Error(`no export for ${condition}`);
}
export const resolveEntry = (map, condition) => resolve(map, condition).file;

// Each file run gets its own state and its own Theme class.
function evaluate(copy) {
  class Theme { constructor(name) { this.name = name; } }
  let current = new Theme('light');
  return { copy, Theme, createTheme: (name) => new Theme(name), setTheme: (t) => { current = t; }, currentTheme: () => current };
}

const c = (s) => `<code>${s}</code>`;

export function makeRuntime(shape) {
  const cache = new Map();
  const log = [];
  let copies = 0;
  const run = (file, who) => {
    if (cache.has(file)) {
      log.push(`${c(file)} is already loaded, so ${who} gets copy ${cache.get(file).copy}.`);
      return cache.get(file);
    }
    const inner = shape.wraps[file];
    if (inner) {
      log.push(`${c(file)} runs and imports ${c(inner)}.`);
      const mod = run(inner, who);
      cache.set(file, mod);
      return mod;
    }
    copies += 1;
    const mod = evaluate(copies);
    cache.set(file, mod);
    log.push(`${c(file)} runs. Copy ${copies} of the theme state starts as light.`);
    return mod;
  };
  const load = (who, condition) => {
    const { key, file } = resolve(shape.exports, condition);
    const esm = condition === 'require' && file.endsWith('.mjs') ? `, an ES module that ${c('require(esm)')} loads` : '';
    log.push(`${who === 'the app' ? 'The app' : 'The calendar'}'s ${c(condition)} matches ${c(`"${key}"`)}: ${c(file)}${esm}`);
    return run(file, who);
  };
  return { load, log, files: () => cache.size, copies: () => copies };
}

export function runApp(key) {
  const rt = makeRuntime(SHAPES[key]);
  const app = rt.load('the app', 'import');
  const dark = app.createTheme('dark');
  app.setTheme(dark);
  rt.log.push(`The app calls ${c('setTheme(dark)')} on copy ${app.copy}.`);
  const cal = rt.load('the calendar', 'require');
  const read = cal.currentTheme().name;
  rt.log.push(`The calendar opens and reads ${c('currentTheme()')} from copy ${cal.copy}: ${read}.`);
  const isTheme = dark instanceof cal.Theme;
  rt.log.push(`Handed the app's dark theme, the calendar checks ${c('theme instanceof Theme')}: ${isTheme}${isTheme ? '.' : ', so it throws "theme must be a Theme".'}`);
  return { copies: rt.copies(), files: rt.files(), app: app.currentTheme().name, calendar: read, isTheme, log: rt.log };
}

const copiesText = (n) => `${n} ${n === 1 ? 'copy' : 'copies'}`;

export function headline(r) {
  return r.copies > 1
    ? { tone: 'bad', text: `${copiesText(r.copies)} of @acme/theme ran. The app set ${r.app}, the calendar read ${r.calendar}, and the theme it was handed failed instanceof Theme.` }
    : { tone: 'ok', text: `${copiesText(r.copies)} of @acme/theme ran. The app set ${r.app}, the calendar read ${r.calendar}, and the theme it was handed passed instanceof Theme.` };
}

const mapText = (key) => {
  const s = SHAPES[key];
  const pairs = Object.entries(s.exports).map(([k, f]) => `"${k}": "${f}"`).join(', ');
  const wrap = Object.entries(s.wraps).map(([w, f]) => `\n// ${w.slice(2)} imports ${f} and re-exports its names`).join('');
  return `"exports": { ${pairs} }${wrap}`;
};

const cell = (ok, text) => `<span class="${ok ? 'dk-ok' : 'dk-bad'} dk-fw-700">${text}</span>`;

function report(r) {
  const h = headline(r);
  const rows = [
    ['Files loaded', `<span class="dk-fw-700">${r.files}</span>`],
    ['Copies of the theme state', cell(r.copies === 1, r.copies)],
    ['Theme the calendar reads', cell(r.calendar === r.app, r.calendar)],
    [c('theme instanceof Theme'), cell(r.isTheme, String(r.isTheme))],
  ];
  return {
    status: status(h.text, h.tone),
    details: `
      <table class="dk-collapse dk-max-w-full dk-m-t8 dk-fs-13">
        <tbody>${rows.map(([k, v]) => `<tr class="dk-border-b"><th scope="row" class="dk-text-left dk-fw-400 dk-p-4-6">${k}</th><td class="dk-p-4-6">${v}</td></tr>`).join('')}</tbody>
      </table>
      <p class="dk-m-t10 dk-fs-12 dk-fw-700">What happened, in order</p>
      <ol class="dk-m-t4 dk-pl-20 dk-fs-12 dk-lh-15 dk-break">${r.log.map((line) => `<li class="dk-p-2-0">${line}</li>`).join('')}</ol>`,
  };
}

function setup(vp, mode, ui) {
  const fixed = mode === 'fixed';
  const key = () => (fixed ? ui.shape : 'dual');
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">The app imports ${c('@acme/theme')} and sets the theme to dark. The older calendar, compiled to CommonJS, requires the same package and reads the theme when it opens. ${fixed
      ? 'The package now gives both of them the same file that holds the state.'
      : 'The package sends import to one file and require to another.'}</p>
    ${fixed ? `<label class="dk-block dk-m-t8 dk-fs-13 dk-fw-700" for="ovtc-shape">Package shape</label>
    <select id="ovtc-shape" data-shape class="dk-block dk-w-full dk-border-box dk-mt-4 dk-p-6-8 dk-r-6 dk-border dk-bg dk-ink dk-font-inherit">
      ${['wrapper', 'esm'].map((k) => `<option value="${k}"${k === ui.shape ? ' selected' : ''}>${SHAPES[k].name}</option>`).join('')}
    </select>` : ''}
    <pre data-map class="dk-m-t8 dk-p-8 dk-r-6 dk-border dk-bg-surface-2 dk-mono dk-fs-12 dk-pre-wrap dk-break"></pre>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Run the app', 'data-run', true)}</div>
    <p data-status role="status" class="dk-m-t10 dk-fs-13 dk-lh-15"></p>
    <div data-out class="dk-fs-13 dk-lh-15"></div>`;
  const map = vp.querySelector('[data-map]');
  const out = vp.querySelector('[data-out]');
  const st = vp.querySelector('[data-status]');
  const run = () => {
    ui.ran = true;
    const r = report(runApp(key()));
    st.innerHTML = r.status;
    out.innerHTML = r.details;
  };
  map.textContent = mapText(key());
  vp.querySelector('[data-run]').addEventListener('click', run);
  const select = vp.querySelector('[data-shape]');
  if (select) select.addEventListener('change', (e) => {
    ui.shape = e.target.value;
    map.textContent = mapText(key());
    if (ui.ran) run();
  });
  if (ui.ran) run();
}

export function initDemo(root) {
  const ui = { shape: 'wrapper', ran: false };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
