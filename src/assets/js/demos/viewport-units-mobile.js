import { wireToggleDemo, PRM } from './_demo-utils.js';

const LARGE = 520;
const BAR = 64;
const UNITS = ['vh', 'svh', 'lvh', 'dvh'];
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';

let teardown = null;

const measure = (unit) => {
  if (!CSS.supports('height', `100${unit}`)) return 'not supported';
  const d = document.createElement('div');
  d.style.cssText = `position:fixed;top:0;left:-9999px;width:1px;height:100${unit};visibility:hidden;pointer-events:none;`;
  document.body.append(d);
  const h = Math.round(d.getBoundingClientRect().height);
  d.remove();
  return `${h} px`;
};

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  let raf = 0;
  let idle = 0;
  teardown = () => { ac.abort(); cancelAnimationFrame(raf); clearTimeout(idle); };
  const fixed = mode === 'fixed';
  const ease = PRM ? 'none' : 'transform .3s ease, height .3s ease';
  let barShown = true;

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;">
      <div aria-hidden="true" style="position:relative;flex:none;box-sizing:content-box;width:232px;max-width:calc(100% - 18px);height:${LARGE}px;border:9px solid #26231f;border-radius:30px;overflow:hidden;background:#fff;color:#1f1d1a;font:13px/1.4 system-ui,sans-serif;">
        <div data-app style="position:absolute;left:0;right:0;top:0;height:${LARGE}px;display:flex;flex-direction:column;background:#fbfaf7;transition:${ease};">
          <div style="padding:14px 14px 8px;font-weight:600;font-size:15px;">Checkout</div>
          <div style="padding:0 14px;flex:1;">
            ${['Margherita pizza|$14.00', 'Garlic bread|$5.50', 'Lemonade ×2|$7.00', 'Delivery|$3.00'].map((r) => { const [a, b] = r.split('|'); return `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #e6e2da;"><span>${a}</span><span>${b}</span></div>`; }).join('')}
            <div style="display:flex;justify-content:space-between;padding:10px 0;font-weight:600;"><span>Total</span><span>$29.50</span></div>
          </div>
          <div style="padding:10px 14px 14px;"><span style="display:block;text-align:center;padding:12px;border-radius:10px;background:#B8562F;color:#fff;font-weight:600;">Pay $29.50</span></div>
        </div>
        <div data-bar style="position:absolute;left:0;right:0;bottom:0;height:${BAR}px;box-sizing:border-box;padding:10px 12px;background:#eceae5;border-top:1px solid #cfcac0;transition:${ease};">
          <div style="padding:7px 10px;border-radius:9px;background:#fff;color:#555;font-size:12px;text-align:center;">🔒 shop.example</div>
        </div>
      </div>
      <div style="flex:1;min-width:200px;">
        <button type="button" data-scroll style="${BTN}">Scroll the page</button>
        <p data-state aria-live="polite" style="margin:10px 0 0;font-size:13px;color:var(--casebook-ink);"></p>
        <p style="margin:8px 0 0;${MONO}color:var(--casebook-ink-muted);">checkout: height: ${fixed ? '100dvh' : '100vh'}</p>
      </div>
    </div>
    <div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--casebook-border);">
      <p style="margin:0 0 6px;font-size:13px;color:var(--casebook-ink);">Your browser right now</p>
      <div data-real style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:4px 12px;${MONO}color:var(--casebook-ink-muted);"></div>
    </div>`;

  const app = vp.querySelector('[data-app]');
  const bar = vp.querySelector('[data-bar]');
  const state = vp.querySelector('[data-state]');
  const scrollBtn = vp.querySelector('[data-scroll]');
  const real = vp.querySelector('[data-real]');

  const render = () => {
    const visible = LARGE - (barShown ? BAR : 0);
    const height = fixed ? visible : LARGE;
    app.style.height = `${height}px`;
    bar.style.transform = barShown ? 'none' : `translateY(${BAR}px)`;
    const covered = Math.max(0, height - visible);
    scrollBtn.textContent = barShown ? 'Scroll the page' : 'Scroll back to the top';
    state.textContent = `Toolbar ${barShown ? 'showing' : 'hidden'}. Visible area ${visible} px, checkout ${height} px. ${covered ? `Pay button hidden: the bottom ${covered} px is behind the toolbar.` : 'Pay button visible.'}`;
  };

  const readReal = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const rows = UNITS.map((u) => [`100${u}`, measure(u)]);
      rows.push(['innerHeight', `${window.innerHeight} px`]);
      if (window.visualViewport) rows.push(['visualViewport', `${Math.round(window.visualViewport.height)} px`]);
      real.innerHTML = rows.map(([k, v]) => `<span style="white-space:nowrap;">${k}: <strong style="color:var(--casebook-ink);">${v}</strong></span>`).join('');
    });
  };

  scrollBtn.addEventListener('click', () => { barShown = !barShown; render(); }, { signal: ac.signal });
  window.addEventListener('resize', readReal, { signal: ac.signal });
  window.visualViewport?.addEventListener('resize', readReal, { signal: ac.signal });
  window.addEventListener('scroll', () => { clearTimeout(idle); idle = setTimeout(readReal, 150); }, { passive: true, signal: ac.signal });
  render();
  readReal();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
