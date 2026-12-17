import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  function setup(vp, width) {
    vp.innerHTML = `<div style="padding:16px;">
<div role="region" aria-label="Small demo page" tabindex="0" style="overflow-x:auto;border:1px solid var(--casebook-border);border-radius:8px;background:var(--casebook-surface);">
  <div style="width:${width};box-sizing:border-box;padding:24px 12px;background:var(--casebook-accent);color:var(--casebook-accent-contrast);font-size:13px;font-weight:700;">Banner: width ${width.replace('calc(100% + 15px)', '100% + 15px')}</div>
  <p style="margin:0;padding:12px;font-size:13px;color:var(--casebook-ink-muted);">The rest of the page fits.</p>
</div>
<p data-out style="margin:10px 0 0;font-size:12px;color:var(--casebook-ink);"></p></div>`;
    const page = vp.querySelector('[role="region"]');
    const extra = page.scrollWidth - page.clientWidth;
    vp.querySelector('[data-out]').textContent = `scrollWidth ${page.scrollWidth}, clientWidth ${page.clientWidth}: ${extra > 0 ? `${extra}px sticks out` : 'nothing sticks out'}`;
  }
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'calc(100% + 15px)'),
    renderFixed: (vp) => setup(vp, '100%'),
  });
}
