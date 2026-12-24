export const ORDER = ['no-default', 'too-small', 'wider-than-screen'];
export const LADDER = [160, 240, 320, 480, 640, 768, 960, 1080, 1280, 1440, 1600, 1920, 2048, 2560, 3200, 3840];
const VIEWPORTS = [320, 360, 375, 390, 414, 768, 1024, 1280, 1440, 1920, 2560];
const MIME = { avif: 'image/avif', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };
const num = (n) => String(Math.round(n * 100) / 100);

function term(text) {
  const t = text.replace(/\s+/g, '');
  const m = t.match(/^(?:([\d.]+)vw)?(?:([+-]?)([\d.]+)px)?$/);
  if (!t || !m || (!m[1] && !m[3]) || (m[1] && m[3] && !m[2])) throw new Error(`"${text.trim()}" is not a width in vw or px, such as 100vw, 560px or 50vw - 24px.`);
  return { vw: m[1] ? Number(m[1]) : 0, px: m[3] ? Number(`${m[2] || ''}${m[3]}`) : 0 };
}

const show = ({ vw, px }) => (vw && px ? `calc(${num(vw)}vw ${px < 0 ? '-' : '+'} ${num(Math.abs(px))}px)` : vw ? `${num(vw)}vw` : `${num(px)}px`);

export function parseSlot(text) {
  let t = String(text || '').trim();
  if (!t) throw new Error('Give the image a width, such as 100vw.');
  const min = t.match(/^min\((.*)\)$/i);
  const parts = min ? min[1].split(',') : [t];
  const terms = parts.map((p) => term(p.trim().replace(/^calc\((.*)\)$/i, '$1')));
  return { terms, text: min ? `min(${terms.map(show).join(', ')})` : show(terms[0]) };
}

export const slotAt = (slot, viewport) => Math.max(0, Math.round(Math.min(...slot.terms.map(({ vw, px }) => (vw * viewport) / 100 + px))));

const ordered = (rules) => [...rules].sort((a, b) => (b.min ?? -1) - (a.min ?? -1));
const ruleAt = (rules, viewport) => ordered(rules).find((r) => r.min == null || viewport >= r.min);
const DEFAULT = { slot: { terms: [{ vw: 100, px: 0 }], text: '100vw' } };

export function sizesAttr(rules, { auto = false } = {}) {
  const list = ordered(rules).map((r) => (r.min == null ? r.slot.text : `(min-width: ${r.min}px) ${r.slot.text}`));
  return [...(auto ? ['auto'] : []), ...list].join(', ');
}

function viewports(rules) {
  const edges = rules.flatMap((r) => (r.min == null ? [] : [r.min - 1, r.min]));
  return [...new Set([...VIEWPORTS, ...edges])].filter((v) => v >= 320).sort((a, b) => a - b);
}

const slotOf = (rules, v) => slotAt((ruleAt(rules, v) || DEFAULT).slot, v);

export function needs(rules, { widths, dpr }) {
  return viewports(rules).map((v) => {
    const slot = slotOf(rules, v);
    const need = Array.from({ length: dpr }, (_, i) => slot * (i + 1));
    return { viewport: v, slot, need, pick: need.map((n) => widths.find((w) => w >= n) ?? widths[widths.length - 1] ?? null) };
  });
}

export function candidates(rules, { dpr, source }) {
  const slots = viewports(rules).map((v) => slotOf(rules, v)).filter((s) => s > 0);
  const low = Math.min(...slots);
  const high = Math.max(...slots) * dpr;
  const from = LADDER.find((w) => w >= low) ?? LADDER[LADDER.length - 1];
  const to = LADDER.find((w) => w >= high) ?? LADDER[LADDER.length - 1];
  const list = LADDER.filter((w) => w >= from && w <= Math.min(to, source));
  if (source < to && !list.includes(source)) list.push(source);
  return list.length ? list : [source];
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function build({ pattern, ext, formats, width, height, alt, lcp, dpr, auto = false, rules }) {
  if (!pattern.includes('{w}')) throw new Error('The file name needs {w} where the width goes, such as /images/hero-{w}.{ext}.');
  const widths = candidates(rules, { dpr, source: width });
  const file = (w, x) => pattern.replaceAll('{w}', w).replaceAll('{ext}', x);
  const srcset = (x) => widths.map((w) => `${file(w, x)} ${w}w`).join(', ');
  const sizes = sizesAttr(rules, { auto: auto && !lcp });
  const top = Math.max(...viewports(rules).map((v) => slotOf(rules, v)));
  const src = widths.find((w) => w >= top) ?? widths[widths.length - 1];
  const extra = formats.filter((f) => f !== ext);
  const img = `<img src="${esc(file(src, ext))}" srcset="${esc(srcset(ext))}" sizes="${esc(sizes)}" width="${width}" height="${height}" alt="${esc(alt)}"${lcp ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`;
  const html = extra.length
    ? ['<picture>', ...extra.map((f) => `  <source type="${MIME[f]}" srcset="${esc(srcset(f))}" sizes="${esc(sizes)}">`), `  ${img}`, '</picture>'].join('\n')
    : img;

  const rows = needs(rules, { widths, dpr });
  const warnings = [];
  if (!rules.some((r) => r.min == null)) warnings.push({ id: 'no-default', below: Math.min(...rules.map((r) => r.min)) });
  const biggest = rows.reduce((a, r) => (r.need[dpr - 1] > (a?.need[dpr - 1] ?? 0) ? r : a), null);
  if (biggest && biggest.need[dpr - 1] > width) warnings.push({ id: 'too-small', at: { viewport: biggest.viewport, need: biggest.need[dpr - 1] }, source: width });
  const wide = rows.find((r) => r.slot > r.viewport);
  if (wide) warnings.push({ id: 'wider-than-screen', at: { viewport: wide.viewport, slot: wide.slot } });
  return { html, widths, rows, warnings, files: widths.length * (extra.length + 1) };
}
