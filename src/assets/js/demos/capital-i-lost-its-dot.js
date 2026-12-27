import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">A Turkish travel page. The city name is typed in lower case and CSS makes the heading upper case. The page ${fixed ? 'says <code>lang="tr"</code>' : 'does not mark this text as Turkish'}.</p>
      <div class="dk-mt-8"${fixed ? ' lang="tr"' : ''}><p class="dk-m-0 dk-fs-16 dk-fw-700 dk-tt-uppercase" data-city>istanbul</p></div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const shown = vp.querySelector('[data-city]').innerText;
    vp.querySelector('[data-out]').innerHTML = shown.startsWith('İ')
      ? `The heading reads <strong class="dk-ok">${shown}</strong>. The dot is kept.`
      : `The heading reads <strong class="dk-bad">${shown}</strong>. Turkish readers see a different letter.`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
