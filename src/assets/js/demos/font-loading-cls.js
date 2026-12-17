import { wireToggleDemo } from './_demo-utils.js';

const FONT = '/assets/fonts/plus-jakarta-sans-latin.woff2';
const LATE = 1500;
const BTN = 'padding:8px 14px;min-height:44px;border:1px solid var(--casebook-border);border-radius:7px;background:var(--casebook-surface-2);color:var(--casebook-ink);font:inherit;font-size:14px;cursor:pointer;';
const RULE = `@font-face {
  font-family: 'Demo Fallback';
  src: local('Arial'), local('Liberation Sans'), local('Roboto');
  size-adjust: 106.1%;
  ascent-override: 97.9%;
  descent-override: 20.9%;
  line-gap-override: 0%;
}`;

export function initDemo(root) {
  const style = document.createElement('style');
  style.textContent = RULE;
  root.append(style);
  let face = null;
  let timer = 0;

  function render(vp, fixed) {
    clearTimeout(timer);
    if (face) document.fonts.delete(face);
    const stack = fixed ? "'Demo Brand','Demo Fallback',Arial,sans-serif" : "'Demo Brand',Arial,sans-serif";
    vp.innerHTML = `<div style="padding:14px 12px;">
      <button type="button" data-run style="${BTN}">Load the page</button>
      <div data-card style="position:relative;box-sizing:border-box;width:226px;min-height:226px;margin:12px 0;padding:12px;border:1px solid var(--casebook-border);border-radius:8px;background:var(--casebook-bg);color:var(--casebook-ink);">
        <p data-title style="margin:0 0 8px;font-family:${stack};font-size:24px;line-height:1.25;">Lightweight jacket with deep hood</p>
        <p style="margin:0 0 12px;font-size:14px;">£120</p>
        <span data-cart style="display:block;box-sizing:border-box;height:44px;padding:11px;border-radius:7px;background:var(--casebook-accent);color:var(--casebook-accent-contrast);font-size:14px;line-height:22px;text-align:center;">Add to cart</span>
        <span data-was hidden style="position:absolute;left:12px;right:12px;box-sizing:border-box;height:44px;border:2px dashed var(--casebook-ink);border-radius:7px;"></span>
      </div>
      <p data-say role="status" style="margin:0;min-height:4.5em;font-size:14px;line-height:1.5;color:var(--casebook-ink);">The web font arrives 1.5 seconds late, like on a slow connection. Watch the button.</p>
    </div>`;
    const $ = (sel) => vp.querySelector(sel);

    $('[data-run]').addEventListener('click', async () => {
      clearTimeout(timer);
      if (face) document.fonts.delete(face);
      $('[data-was]').hidden = true;
      $('[data-say]').textContent = 'The headline is in the fallback font. The web font is on its way.';
      const next = new FontFace('Demo Brand', `url(${FONT})`);
      face = next;
      try { await next.load(); } catch {
        $('[data-say]').textContent = 'The font file did not load, so the page keeps the fallback.';
        return;
      }
      if (face !== next || !vp.contains($('[data-cart]'))) return;
      timer = setTimeout(() => {
        const cart = $('[data-cart]');
        const before = cart.offsetTop;
        document.fonts.add(next);
        const moved = Math.round(cart.offsetTop - before);
        $('[data-was]').style.top = `${before}px`;
        $('[data-was]').hidden = moved === 0;
        $('[data-say]').innerHTML = moved === 0
          ? '<strong>The button moved 0 px.</strong> The letters changed shape, and every line stayed where it was.'
          : `<strong>The button moved ${Math.abs(moved)} px.</strong> The dashed box is where it was when you aimed for it.`;
      }, LATE);
    });
  }

  wireToggleDemo(root, { renderBroken: (vp) => render(vp, false), renderFixed: (vp) => render(vp, true), defaultState: 'broken' });
}
