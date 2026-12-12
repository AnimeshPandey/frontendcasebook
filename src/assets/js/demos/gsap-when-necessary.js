import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const BUSY = 600;
const DIST = 180;
const DUR = 1200;
const ROWS = {
  broken: [['Button hover lift', 'gsap.to()'], ['Dropdown open', 'gsap.to()'], ['Cards fade in on scroll', 'ScrollTrigger'], ['Hero sequence, 6 steps', 'gsap.timeline()']],
  fixed: [['Button hover lift', 'CSS transition'], ['Dropdown open', 'CSS transition'], ['Cards fade in on scroll', 'CSS view() timeline'], ['Hero sequence, 6 steps', 'gsap.timeline(), loaded on the home page']],
};

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead><tr><th scope="col" style="text-align:left;padding:4px 0;border-bottom:1px solid var(--casebook-border);">Animation</th><th scope="col" style="text-align:left;padding:4px 0;border-bottom:1px solid var(--casebook-border);">Built with</th></tr></thead>
      <tbody>${ROWS[mode].map(([a, b]) => `<tr><td style="padding:4px 8px 4px 0;border-bottom:1px solid var(--casebook-border);">${a}</td><td style="padding:4px 0;border-bottom:1px solid var(--casebook-border);"><code>${b}</code></td></tr>`).join('')}</tbody>
    </table>
    <p style="margin:8px 0 0;font-size:13px;">JavaScript for these on every page: <strong style="color:${fixed ? OK : BAD};">${fixed ? '0 KB' : '27.4 KB gzipped (gsap 3.15 core), plus ScrollTrigger'}</strong></p>
    <div style="margin-top:10px;padding:10px;border:1px solid var(--casebook-border);border-radius:8px;">
      <div style="position:relative;height:36px;"><div data-ball style="position:absolute;left:0;top:4px;width:28px;height:28px;border-radius:50%;background:currentColor;"></div></div>
      <button type="button" data-run style="${BTN}font-weight:600;margin-top:6px;">Slide it while the page is busy</button>
    </div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const ball = $('[data-ball]');
  const out = $('[data-out]');
  const busy = () => { const end = performance.now() + BUSY; while (performance.now() < end) { /* busy */ } };
  const x = () => new DOMMatrix(getComputedStyle(ball).transform).m41;

  $('[data-run]').addEventListener('click', () => {
    ball.style.transition = 'none';
    ball.style.transform = 'translateX(0)';
    ball.getBoundingClientRect();
    if (PRM) {
      busy();
      out.textContent = 'Reduced motion is on, so the slide is skipped. The main thread was blocked for 600 ms either way.';
      return;
    }
    if (fixed) {
      ball.style.transition = `transform ${DUR}ms linear`;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        ball.style.transform = `translateX(${DIST}px)`;
        setTimeout(() => {
          busy();
          const pos = x();
          out.innerHTML = `CSS transition: <strong style="color:${OK};">the slide kept moving</strong> while the main thread was blocked, and had reached ${Math.round(pos)} px when it came back. Transforms run on the compositor.`;
        }, 200);
      }));
      return;
    }
    const start = performance.now();
    let frames = 0;
    let during = 0;
    let busyFrom = 0;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / DUR);
      ball.style.transform = `translateX(${t * DIST}px)`;
      frames += 1;
      if (busyFrom && now - busyFrom < BUSY) during += 1;
      if (t < 1) requestAnimationFrame(tick);
      else out.innerHTML = `requestAnimationFrame tween, the way JS animation libraries run: <strong style="color:${BAD};">${during} ${during === 1 ? 'frame' : 'frames'}</strong> drawn during the 600 ms block, so the slide froze and then jumped. ${frames} frames in total.`;
    };
    requestAnimationFrame(tick);
    setTimeout(() => { busyFrom = performance.now(); busy(); }, 200);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
