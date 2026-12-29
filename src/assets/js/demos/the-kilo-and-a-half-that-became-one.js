import { wireToggleDemo } from './_demo-utils.js';

const LOCALE = 'de-DE';
const TYPED = '1,5';
const PRICE_PER_KG = 12;

// Ask the locale which marks it uses, then accept only that shape.
function readNumber(text, locale) {
  const parts = new Intl.NumberFormat(locale).formatToParts(11111.1);
  const group = parts.find((p) => p.type === 'group').value;
  const decimal = parts.find((p) => p.type === 'decimal').value;
  const g = group.replace(/\./g, '\\.');
  const d = decimal.replace(/\./g, '\\.');
  const shape = new RegExp(`^(\\d+|\\d{1,3}(${g}\\d{3})+)(${d}\\d+)?$`);
  const clean = text.trim();
  if (!shape.test(clean)) return NaN;
  return Number(clean.split(group).join('').replace(decimal, '.'));
}

export function initDemo(root) {
  const draw = (vp, parse) => {
    const kilos = parse(TYPED);
    const price = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'EUR' });
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">A buyer in Germany types <code>${TYPED}</code> into the weight box. Flour costs ${price.format(PRICE_PER_KG)} a kilo.</p>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15">Read as: <strong data-read></strong></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    vp.querySelector('[data-read]').textContent = `${new Intl.NumberFormat(LOCALE).format(kilos)} kg`;
    const state = vp.querySelector('[data-state]');
    state.textContent = `Total: ${price.format(kilos * PRICE_PER_KG)}`;
    state.className = kilos === 1.5 ? 'dk-ok' : 'dk-bad';
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, (text) => Number.parseFloat(text)),
    renderFixed: (vp) => draw(vp, (text) => readNumber(text, LOCALE)),
  });
}
