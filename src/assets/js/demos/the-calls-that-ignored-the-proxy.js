import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

export function play({ used, excluded = true }) {
  const rows = [
    // The outside API is reachable only through the proxy, the inside one only directly.
    { to: 'Exchange rate API, outside', viaProxy: used, needsProxy: true },
    { to: 'Orders API, inside', viaProxy: used && !excluded, needsProxy: false },
  ].map((row) => ({ ...row, arrives: row.viaProxy === row.needsProxy }));
  return { rows, failed: rows.filter((row) => !row.arrives).length };
}

export function initDemo(root) {
  let forgot = false;
  let used = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="forgot"> <span>Leave the inside host out of NO_PROXY</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'forgot') return;
        forgot = event.target.checked;
        draw(vp);
      });
    }
    const { rows, failed } = play({ used, excluded: !forgot });
    const summary = failed ? `${failed} of 2 calls took a route that does not work.` : 'Both calls arrived.';
    vp.querySelector('[data-out]').innerHTML = `
      <ul class="dk-m-0">${rows.map((row) => `<li>${row.to}: ${row.viaProxy ? 'through the proxy' : 'direct'}, <strong>${row.arrives ? 'arrives' : 'fails'}</strong>.</li>`).join('')}</ul>
      <p class="dk-m-0 dk-mt-10" role="status">${status(summary, failed ? 'bad' : 'ok')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { used = false; draw(vp); },
    renderFixed: (vp) => { used = true; draw(vp); },
  });
}
