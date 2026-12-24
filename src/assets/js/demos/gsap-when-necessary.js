import { wireToggleDemo, PRM } from './_demo-utils.js';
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
    <table class="dk-w-full dk-collapse dk-fs-13">
      <thead><tr><th class="dk-text-left dk-p-4-0 dk-border-b" scope="col">Animation</th><th class="dk-text-left dk-p-4-0 dk-border-b" scope="col">Built with</th></tr></thead>
      <tbody>${ROWS[mode].map(([a, b]) => `<tr><td class="dk-p-4-8-4-0 dk-border-b">${a}</td><td class="dk-p-4-0 dk-border-b"><code>${b}</code></td></tr>`).join('')}</tbody>
    </table>
    <p class="dk-m-t8 dk-fs-13">JavaScript for these on every page: <strong class="${fixed ? 'dk-ok' : 'dk-bad'}">${fixed ? '0 KB' : '27.4 KB gzipped (gsap 3.15 core), plus ScrollTrigger'}</strong></p>
    <div class="dk-mt-10 dk-p-10 dk-border dk-r-8">
      <div class="dk-relative dk-h-36"><div class="dk-absolute dk-left-0 dk-top-4 dk-w-28 dk-h-28 dk-r-full dk-bg-currentcolor" data-ball></div></div>
      <button class="dk-btn dk-mt-6" type="button" data-run>Slide it while the page is busy</button>
    </div>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;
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
          out.innerHTML = `CSS transition: <strong class="dk-ok">the slide kept moving</strong> while the main thread was blocked, and had reached ${Math.round(pos)} px when it came back. Transforms run on the compositor.`;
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
      else out.innerHTML = `requestAnimationFrame tween, the way JS animation libraries run: <strong class="dk-bad">${during} ${during === 1 ? 'frame' : 'frames'}</strong> drawn during the 600 ms block, so the slide froze and then jumped. ${frames} frames in total.`;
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
