import { wireToggleDemo } from './_demo-utils.js';

const MAX_Z = 2147483647;

export function initDemo(root) {
  function setup(vp, portal) {
    const panel = `<div data-panel style="position:absolute;top:56px;${portal ? 'left:12%;width:70%' : 'left:30%;width:175%'};padding:10px 12px;box-sizing:border-box;background:var(--casebook-accent);color:var(--casebook-accent-contrast);border-radius:6px;font-size:13px;line-height:1.5;">Menu<br><span data-z></span></div>`;
    const btn = 'padding:5px 14px;background:var(--casebook-surface-2);border:1px solid var(--casebook-border);border-radius:6px;font-size:13px;cursor:pointer;min-height:44px;color:var(--casebook-ink);';
    vp.innerHTML = `<div style="padding:14px 16px;">
<div data-scene style="position:relative;height:170px;border-radius:6px;overflow:hidden;border:1px solid var(--casebook-border);">
  <div style="position:absolute;inset:0 60% 0 0;transform:translateX(0);background:var(--casebook-surface-2);padding:10px;box-sizing:border-box;font-size:12px;color:var(--casebook-ink);">Sidebar<br>transform${portal ? '' : panel}</div>
  <div data-main style="position:absolute;inset:0 0 0 40%;z-index:1;background:var(--casebook-surface);border-left:1px solid var(--casebook-border);padding:10px;box-sizing:border-box;font-size:12px;color:var(--casebook-ink);">Content<br>z-index: 1</div>
  ${portal ? panel : ''}
</div>
<button type="button" data-raise style="${btn}font-weight:600;margin-top:12px;">Raise the menu's z-index</button>
<p data-out aria-live="polite" style="font-size:13px;line-height:1.5;margin:10px 0 0;min-height:40px;color:var(--casebook-ink);"></p>
</div>`;

    const menu = vp.querySelector('[data-panel]');
    const main = vp.querySelector('[data-main]');
    const raise = vp.querySelector('[data-raise]');
    let z = portal ? 2 : 10;

    function show() {
      menu.style.zIndex = z;
      vp.querySelector('[data-z]').textContent = 'z-index: ' + z.toLocaleString('en');
      const m = menu.getBoundingClientRect();
      const c = main.getBoundingClientRect();
      const at = document.elementsFromPoint((c.left + m.right) / 2, m.top + m.height / 2).find(e => e === main || menu.contains(e));
      const where = portal ? 'The menu sits outside the sidebar, next to the content.' : 'The menu sits inside the sidebar, and the whole sidebar is below the content.';
      out.textContent = `Menu z-index: ${z.toLocaleString('en')}. On top where they cross: ${at === main ? 'the content' : at ? 'the menu' : 'scroll here to check'}. ${where}`;
      raise.disabled = z >= MAX_Z;
    }
    const out = vp.querySelector('[data-out]');
    raise.addEventListener('click', () => { z = Math.min(z * 100, MAX_Z); show(); });
    show();
    new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); show(); } }, { threshold: 0.9 }).observe(menu.closest('[data-scene]'));
  }

  wireToggleDemo(root, {
    renderBroken: vp => setup(vp, false),
    renderFixed:  vp => setup(vp, true),
  });
}
