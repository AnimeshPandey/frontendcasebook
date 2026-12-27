import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export const LINK = 'https://example.test/invite/8F2K';
const WAIT = 1200;

// Models a link that arrives after the click's permission has run out: only a write started in the click gets through.
// The reader's clipboard is never touched.
export function writeAllowed(startedInClick) {
  return startedInClick;
}

export function initDemo(root) {
  let fixed = false;
  let timer;

  const draw = (vp) => {
    clearTimeout(timer);
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <p class="dk-m-0 dk-fs-13 dk-lh-15">The invite link has to be made on the server first, which takes a moment.</p>
        <div class="dk-mt-8">${btn('Copy invite link', 'data-copy', true)}</div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" role="status" data-out></div>
        <p class="dk-mt-8 dk-fs-13">The demo pretends the wait used up the permission. It does not touch your clipboard.</p>`;
      vp.addEventListener('click', (event) => {
        if (!event.target.closest('button[data-copy]')) return;
        const out = vp.querySelector('[data-out]');
        clearTimeout(timer);
        const startedInClick = fixed;
        out.innerHTML = '<p class="dk-m-0">Asking the server for the link…</p>';
        timer = setTimeout(() => {
          out.innerHTML = writeAllowed(startedInClick)
            ? `<p class="dk-m-0"><strong class="dk-ok">Copied.</strong></p><p class="dk-m-t6 dk-break-word"><code>${LINK}</code></p>`
            : '<p class="dk-m-0"><strong class="dk-bad">NotAllowedError: the link arrived too late. Nothing was copied.</strong></p>';
        }, WAIT);
      });
    }
    vp.querySelector('[data-out]').innerHTML = `<p class="dk-m-0"><code>${fixed ? 'clipboard.write([new ClipboardItem({ "text/plain": promise })])' : 'const link = await getLink(); clipboard.writeText(link)'}</code></p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { fixed = false; draw(vp); },
    renderFixed: (vp) => { fixed = true; draw(vp); },
  });
}
