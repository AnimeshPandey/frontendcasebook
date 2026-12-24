// Arial, Helvetica and Liberation Sans share widths, as do the other groups, so one set of overrides fits each group.
export const FALLBACKS = {
  arial: { label: 'Arial, Helvetica or Liberation Sans', locals: ['Arial', 'Helvetica', 'Liberation Sans'], generic: 'sans-serif' },
  roboto: { label: 'Roboto', locals: ['Roboto'], generic: 'sans-serif' },
  times: { label: 'Times New Roman, Times or Liberation Serif', locals: ['Times New Roman', 'Times', 'Liberation Serif'], generic: 'serif' },
  georgia: { label: 'Georgia', locals: ['Georgia'], generic: 'serif' },
  courier: { label: 'Courier New, Courier or Liberation Mono', locals: ['Courier New', 'Courier', 'Liberation Mono'], generic: 'monospace' },
};

const pct = (n) => Math.round(n * 10000) / 100;

export function overrides(web, fallback, size) {
  const adjust = web.width / fallback.width;
  const of = (v) => pct(Math.max(0, v) / (size * adjust));
  return { sizeAdjust: pct(adjust), ascent: of(web.ascent), descent: of(web.descent), lineGap: of(web.lineGap) };
}

const str = (s) => `"${String(s).replace(/[\\"]/g, '\\$&').replace(/[\n\r\f]/g, ' ')}"`;

export function fontFaceCss({ family, fallback, o }) {
  const f = FALLBACKS[fallback];
  const name = `${family} Fallback`;
  return `@font-face {
  font-family: ${str(name)};
  src: ${f.locals.map((l) => `local(${str(l)})`).join(', ')};
  size-adjust: ${o.sizeAdjust}%;
  ascent-override: ${o.ascent}%;
  descent-override: ${o.descent}%;
  line-gap-override: ${o.lineGap}%;
}

body {
  font-family: ${str(family)}, ${str(name)}, ${f.generic};
}`;
}

const NOISE = /^(latin|ext|cyrillic|greek|vietnamese|hebrew|arabic|devanagari|subset|regular|normal|italic|bold|semibold|medium|light|thin|black|extrabold|extralight|variable|variablefont|vf|wght|opsz|wdth|ital|v\d+|\d+)$/i;

export function familyFromFile(file) {
  const base = String(file).replace(/\.[a-z0-9]+$/i, '').split(/[-_\s,]+/).filter(Boolean);
  const words = [];
  for (const w of base) {
    const plain = w.replace(/(Semibold|Bold|Medium|Light|Thin|Black|Regular|Italic|ExtraBold|ExtraLight|VariableFont)+$/, '');
    if (NOISE.test(w) || !plain) break;
    words.push(plain === w ? w : plain);
    if (plain !== w) break;
  }
  return words.length ? words.map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') : 'My Font';
}
