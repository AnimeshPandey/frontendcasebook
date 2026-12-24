import { h, fill, caseMap, caseLine, size } from './shared.mjs';
import { overrides, fontFaceCss, familyFromFile, FALLBACKS } from './fonts.mjs';

const root = document.querySelector('[data-tool="fonts"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const nf = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });
const SIZE = 1000;
const WEB = 'cb-font-probe';
const ADJUSTED = 'cb-font-fallback';
const ctx = document.createElement('canvas').getContext('2d');
let face = null;
let adjusted = null;
let css = '';
let fileName = '';

const status = (text, bad) => {
  $('[data-status]').textContent = text;
  $('[data-status]').classList.toggle('tool-status--bad', Boolean(bad));
};

function measureText(family, text) {
  ctx.font = `${SIZE}px ${family}`;
  const m = ctx.measureText(text);
  const probe = h('div', { class: 'font-probe' }, 'Hg');
  probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;line-height:normal;font:${SIZE}px ${family};line-height:normal`;
  document.body.append(probe);
  const line = probe.getBoundingClientRect().height;
  probe.remove();
  return { width: m.width, ascent: m.fontBoundingBoxAscent, descent: m.fontBoundingBoxDescent, lineGap: line - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent };
}

const quoted = (n) => `"${n.replace(/"/g, '\\"')}"`;
function installed(name) {
  ctx.font = `${SIZE}px monospace`;
  const mono = ctx.measureText('mmmmmmmmmmlli').width;
  ctx.font = `${SIZE}px serif`;
  const serif = ctx.measureText('mmmmmmmmmmlli').width;
  ctx.font = `${SIZE}px ${quoted(name)}, monospace`;
  const a = ctx.measureText('mmmmmmmmmmlli').width;
  ctx.font = `${SIZE}px ${quoted(name)}, serif`;
  const b = ctx.measureText('mmmmmmmmmmlli').width;
  return a !== mono || b !== serif;
}

function fillFallbacks() {
  const sel = $('[data-fallback]');
  let first = null;
  fill(sel, Object.entries(FALLBACKS).map(([id, f]) => {
    const here = f.locals.find(installed);
    if (here && !first) first = id;
    return h('option', { value: id, disabled: !here, 'data-local': here || '' }, here ? f.label : `${f.label} (not on this device)`);
  }));
  if (first) sel.value = first;
}

function lines(el) {
  const r = document.createRange();
  r.selectNodeContents(el);
  return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
}

function proof(title, family) {
  const box = h('p', { class: 'font-proof__box' }, $('[data-text]').value);
  box.style.fontFamily = family;
  return { fig: h('figure', { class: 'font-proof' }, h('figcaption', {}, title), box), box };
}

async function draw() {
  if (!face) return;
  const text = $('[data-text]').value.trim() || 'Hamburgefontsiv';
  const id = $('[data-fallback]').value;
  const opt = $('[data-fallback]').selectedOptions[0];
  if (!id || !opt?.dataset.local) {
    status('None of the fallback fonts is on this device, so there is nothing to measure against.', true);
    return;
  }
  const local = opt.dataset.local;
  const web = measureText(quoted(WEB), text);
  const fb = measureText(quoted(local), text);
  const o = overrides(web, fb, SIZE);
  const family = $('[data-family]').value.trim() || 'My Font';
  css = fontFaceCss({ family, fallback: id, o });
  $('[data-css]').textContent = css;
  fill($('[data-case]'), caseLine(cases, 'font-swap'));

  if (adjusted) document.fonts.delete(adjusted);
  adjusted = new FontFace(ADJUSTED, FALLBACKS[id].locals.map((l) => `local(${quoted(l)})`).join(', '), { sizeAdjust: `${o.sizeAdjust}%`, ascentOverride: `${o.ascent}%`, descentOverride: `${o.descent}%`, lineGapOverride: `${o.lineGap}%` });
  await adjusted.load().catch(() => null);
  document.fonts.add(adjusted);

  const a = proof('Your font', quoted(WEB));
  const b = proof(`${local} as it is`, quoted(local));
  const c = proof(`${local} with the overrides`, quoted(ADJUSTED));
  fill($('[data-proofs]'), a.fig, b.fig, c.fig);
  await document.fonts.ready;
  const m = (x) => ({ h: x.box.getBoundingClientRect().height, n: lines(x.box) });
  const [ma, mb, mc] = [m(a), m(b), m(c)];
  const diff = (x) => Math.abs(x.h - ma.h);
  for (const [x, mx] of [[a, ma], [b, mb], [c, mc]]) x.fig.append(h('p', { class: 'tool-note' }, `${nf.format(mx.h)} px tall, ${mx.n} ${mx.n === 1 ? 'line' : 'lines'}`));
  $('[data-verdict]').textContent = `When your font arrives, the paragraph changes by ${nf.format(diff(mb))} px in height${mb.n !== ma.n ? ` and from ${mb.n} to ${ma.n} lines` : ''} with ${local} as it is, and by ${nf.format(diff(mc))} px${mc.n !== ma.n ? ` and from ${mc.n} to ${ma.n} lines` : ''} with the overrides.`;
  $('[data-out]').dataset.after = String(Math.round(diff(mc) * 10) / 10);
  $('[data-out]').dataset.before = String(Math.round(diff(mb) * 10) / 10);

  const row = (name, x) => [name, nf.format(x.width), nf.format(x.ascent), nf.format(x.descent), nf.format(Math.max(0, x.lineGap))];
  fill($('[data-numbers]'), h('div', { class: 'tool-table-wrap', role: 'region', tabindex: '0', 'aria-labelledby': 'font-numbers' },
    h('table', { class: 'tool-table' }, h('caption', { class: 'tool-note' }, `At ${nf.format(SIZE)} px, in this browser, for the sample text.`),
      h('thead', {}, h('tr', {}, ['Font', 'Sample width', 'Ascent', 'Descent', 'Line gap'].map((t, i) => h('th', { scope: 'col', class: i ? 'tool-num' : null }, t)))),
      h('tbody', {}, [row(family, web), row(local, fb)].map((r) => h('tr', {}, r.map((cell, i) => h(i ? 'td' : 'th', { scope: i ? null : 'row', class: i ? 'tool-num' : null }, cell))))))));
  $('[data-out]').hidden = false;
  status(`Measured ${fileName} against ${local}: size-adjust ${o.sizeAdjust}%.`);
}

async function take(blob, name) {
  status(`Reading ${name}, ${size(blob.size)}…`);
  try {
    const next = new FontFace(WEB, await blob.arrayBuffer());
    await next.load();
    if (face) document.fonts.delete(face);
    face = next;
    document.fonts.add(face);
    fileName = name;
    $('[data-family]').value = familyFromFile(name);
    await draw();
  } catch (e) {
    $('[data-out]').hidden = true;
    status(`Could not read ${name}: this browser could not load it as a font. Use a WOFF2, WOFF, TTF or OTF file.`, true);
  }
}

fillFallbacks();
const file = $('[data-file]');
const zone = $('[data-drop]');
file.addEventListener('change', () => file.files[0] && take(file.files[0], file.files[0].name));
zone.addEventListener('dragover', (e) => {
  e.preventDefault();
  zone.classList.add('is-over');
});
zone.addEventListener('dragleave', () => zone.classList.remove('is-over'));
zone.addEventListener('drop', (e) => {
  e.preventDefault();
  zone.classList.remove('is-over');
  if (e.dataTransfer.files[0]) take(e.dataTransfer.files[0], e.dataTransfer.files[0].name);
});
for (const type of ['dragover', 'drop']) window.addEventListener(type, (e) => e.preventDefault());
$('[data-sample]').addEventListener('click', async (e) => {
  const { sample, name } = e.currentTarget.dataset;
  const res = await fetch(sample);
  take(await res.blob(), name);
});
let timer;
for (const sel of ['[data-text]', '[data-family]']) $(sel).addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(draw, 250);
});
$('[data-fallback]').addEventListener('change', draw);
$('[data-copy]').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(css);
    $('[data-copied]').textContent = 'Copied the CSS.';
  } catch {
    $('[data-copied]').textContent = 'Could not copy. Select the CSS and copy it by hand.';
  }
});
