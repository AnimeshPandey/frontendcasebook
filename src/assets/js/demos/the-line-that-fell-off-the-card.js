import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// The spacing values WCAG 1.4.12 says a page must survive.
export function addSpacing(el) {
  el.style.lineHeight = '1.5';
  el.style.letterSpacing = '0.12em';
  el.style.wordSpacing = '0.16em';
  for (const p of el.querySelectorAll('p')) p.style.marginBottom = '2em';
}

export function hiddenPixels(el) {
  return Math.max(0, el.scrollHeight - el.clientHeight);
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">A card that fitted its design exactly</p>
      <div class="dk-mt-8"><div class="dk-p-12 dk-border dk-r-8" data-card>
        <p class="dk-m-0">Your plan renews on 3 May.</p>
        <p class="dk-m-0">Cancel before then to pay nothing more.</p>
      </div></div>
      <div class="dk-mt-8">${btn('Space the text out', 'data-space', true)}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const card = vp.querySelector('[data-card]');
    // Lock the box at the height its text needs today.
    const height = `${Math.ceil(card.getBoundingClientRect().height)}px`;
    if (fixed) card.style.minHeight = height;
    else card.style.height = height;
    card.style.overflow = 'hidden';
    vp.querySelector('[data-space]').addEventListener('click', () => {
      addSpacing(card);
      const hidden = hiddenPixels(card);
      vp.querySelector('[data-out]').innerHTML = hidden > 1
        ? `<strong class="dk-bad">${hidden} px of the card is now cut off.</strong>`
        : '<strong class="dk-ok">The card grew. All of the text shows.</strong>';
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
