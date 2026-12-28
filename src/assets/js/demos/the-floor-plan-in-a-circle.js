import { wireToggleDemo } from './_demo-utils.js';

const picture = (label) => `<img alt="${label}" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 4 3'%3E%3Crect width='4' height='3' fill='teal'/%3E%3C/svg%3E">`;

export const leaking = `.card img { width: 40px; height: 40px; border-radius: 50%; }`;
export const scoped = `@scope (.card) to (.post) { img { width: 40px; height: 40px; border-radius: 50%; } }`;

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = '<div data-host></div><p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>';
    // A shadow root keeps the demo's styles away from the rest of the page.
    const shadow = vp.querySelector('[data-host]').attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>
      .card { font: 13px/1.5 system-ui, sans-serif; }
      .post img { max-width: 100%; }
      ${fixed ? scoped : leaking}
    </style>
    <div class="card">
      ${picture('Photo of the author')} <strong>Noor</strong>
      <div class="post"><p>The new floor plan:</p>${picture('Floor plan')}</div>
    </div>`;
    const plan = shadow.querySelector('.post img');
    const radius = getComputedStyle(plan).borderTopLeftRadius;
    vp.querySelector('[data-out]').innerHTML = `The floor plan has border-radius <strong class="${radius === '0px' ? 'dk-ok' : 'dk-bad'}">${radius}</strong>.`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
