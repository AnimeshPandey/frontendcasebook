import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const SUPPORTED = CSS.supports('animation-timeline: scroll()');
const CSS_RULES = `
[data-sda] .bar{transform-origin:0 50%;animation:sda-grow linear both;animation-timeline:scroll(nearest block)}
[data-sda] .card{animation:sda-in linear both;animation-timeline:view();animation-range:entry 0% entry 80%}
@keyframes sda-grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes sda-in{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){[data-sda] .card{animation:none}}`;

function setup(vp, mode) {
  const css = mode === 'fixed' && SUPPORTED;
  let busyTimer = 0;
  let updates = 0;
  vp.innerHTML = `
    ${css ? `<style>${CSS_RULES}</style>` : ''}
    <button type="button" data-busy aria-pressed="false" style="${BTN}font-weight:600;">Make the main thread busy</button>
    <div data-scroll ${css ? 'data-sda' : ''} tabindex="0" aria-label="Article, scrollable" style="margin-top:8px;height:240px;overflow:auto;border:1px solid var(--casebook-border);border-radius:8px;">
      <div style="position:sticky;top:0;height:6px;background:var(--casebook-border);z-index:1;"><div class="bar" data-bar style="height:100%;background:${OK};transform-origin:0 50%;transform:scaleX(0);"></div></div>
      ${Array.from({ length: 10 }, (_, i) => `<div class="card" data-card style="margin:10px;padding:12px;border:1px solid var(--casebook-border);border-radius:8px;font-size:13px;">Section ${i + 1}. A paragraph of the article.</div>`).join('')}
    </div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const scroller = $('[data-scroll]');
  const out = $('[data-out]');

  if (!css) {
    const cards = [...vp.querySelectorAll('[data-card]')];
    if (!PRM) cards.forEach((c) => { c.style.opacity = '0'; c.style.transition = 'opacity .3s, transform .3s'; c.style.transform = 'translateY(16px)'; });
    const onScroll = () => {
      updates += 1;
      const max = scroller.scrollHeight - scroller.clientHeight;
      $('[data-bar]').style.transform = `scaleX(${max ? scroller.scrollTop / max : 0})`;
      const bottom = scroller.getBoundingClientRect().bottom;
      cards.forEach((c) => { if (c.getBoundingClientRect().top < bottom - 20) { c.style.opacity = '1'; c.style.transform = 'none'; } });
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  const report = () => {
    if (vp.querySelector('[data-out]') !== out) return;
    out.innerHTML = css
      ? `<strong style="color:${OK};">0 JavaScript updates.</strong> The bar and the fade-ins follow <code>scroll()</code> and <code>view()</code> timelines, so a busy main thread doesn't hold them back.`
      : `Scroll handler runs so far: <strong>${updates}</strong>. ${busyTimer ? `<strong style="color:${BAD};">The main thread is busy, so the bar and cards lag behind your scrolling.</strong>` : 'Turn on the busy main thread and scroll again.'}${mode === 'fixed' && !SUPPORTED ? ' This browser lacks scroll-driven animations, so the fixed version falls back to the script.' : ''}`;
  };
  $('[data-busy]').addEventListener('click', (e) => {
    if (busyTimer) { clearInterval(busyTimer); busyTimer = 0; } else {
      busyTimer = setInterval(() => {
        if (!vp.contains(e.target)) { clearInterval(busyTimer); return; }
        const end = performance.now() + 120;
        while (performance.now() < end) { /* busy */ }
      }, 150);
    }
    e.target.setAttribute('aria-pressed', String(!!busyTimer));
    report();
  });
  scroller.addEventListener('scroll', () => { clearTimeout(scroller._r); scroller._r = setTimeout(report, 200); }, { passive: true });
  report();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
