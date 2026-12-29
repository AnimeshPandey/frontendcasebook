import { wireToggleDemo } from './_demo-utils.js';

const HERE = 'https://shop.example';
// Values someone could put in ?next= on the sign-in link.
const NEXT = [
  '/orders',
  '//evil.example/pay',
  '/\\evil.example',
  'https://shop.example//evil.example',
];

// Broken: looks at the text, then navigates to whatever the text means.
function byText(next) {
  return next.startsWith('/') ? next : '/';
}

// Fixed: parse first, compare origins, and hand on the whole parsed address.
function byOrigin(next) {
  try {
    const url = new URL(next, HERE);
    return url.origin === HERE ? url.href : '/';
  } catch {
    return '/';
  }
}

export function initDemo(root) {
  const draw = (vp, decide) => {
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">After sign in on <code>${HERE}</code>, where does each <code>next</code> value lead?</p>
      <ul class="dk-mt-8 dk-fs-13 dk-lh-15" data-list></ul>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    let away = 0;
    for (const next of NEXT) {
      // Nothing is navigated here. This is the address location.assign would go to.
      const lands = new URL(decide(next), HERE);
      const outside = lands.origin !== HERE;
      if (outside) away += 1;
      const li = document.createElement('li');
      const from = document.createElement('code');
      from.textContent = next;
      const to = document.createElement('code');
      to.textContent = lands.href;
      li.className = outside ? 'dk-bad' : 'dk-ok';
      li.append(from, ' leads to ', to, outside ? ' (another site)' : ' (this site)');
      vp.querySelector('[data-list]').append(li);
    }
    const state = vp.querySelector('[data-state]');
    state.textContent = away ? `${away} of ${NEXT.length} values leave the shop.` : 'Every value stays on the shop.';
    state.className = away ? 'dk-bad' : 'dk-ok';
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, byText),
    renderFixed: (vp) => draw(vp, byOrigin),
  });
}
