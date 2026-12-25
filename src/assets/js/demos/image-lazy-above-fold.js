import { wireToggleDemo, PRM } from './_demo-utils.js';

function setup(vp, eager) {
  vp.innerHTML = `
    <div class="dk-p-14-16">
      <p class="dk-fs-11 dk-faint dk-m-b12">
        ${eager
          ? '✓ Hero: loading="eager" fetchpriority="high". Starts immediately, scheduled first'
          : '✗ Hero: loading="lazy". Fetch waits for layout + intersection check'}
      </p>
      <div class="dk-mb-10">
        <div class="dk-flex dk-between dk-fs-11 dk-muted dk-mb-4">
          <span>Hero image (above the fold)</span>
          <span class="dk-fw-600 dk-ink" id="cbk-lcp-hero-time"></span>
        </div>
        <div class="dk-relative dk-h-16 dk-bg-surface-2 dk-r-4 dk-overflow-hidden">
          <div class="dk-h-full dk-w-0pct ${eager ? 'dk-bg-accent' : 'dk-bg-broken'}" id="cbk-lcp-hero-bar"></div>
        </div>
      </div>
      <div class="dk-mb-12">
        <div class="dk-fs-11 dk-muted dk-mb-4">Below-fold images (still lazy either way)</div>
        <div class="dk-relative dk-h-10 dk-bg-surface-2 dk-r-4 dk-overflow-hidden">
          <div class="dk-h-full dk-w-0pct dk-bg-ink-faint" id="cbk-lcp-below-bar"></div>
        </div>
      </div>
      <p class="dk-fs-12 dk-muted dk-min-h-34 dk-m-b10" id="cbk-lcp-status">Ready.</p>
      <button class="dk-btn dk-btn--primary" id="cbk-lcp-run">▶ Load page</button>
    </div>`;

  const heroBar = vp.querySelector('#cbk-lcp-hero-bar');
  const heroTime = vp.querySelector('#cbk-lcp-hero-time');
  const belowBar = vp.querySelector('#cbk-lcp-below-bar');
  const status = vp.querySelector('#cbk-lcp-status');
  const btn = vp.querySelector('#cbk-lcp-run');

  // Illustrative timings, not measured: lazy delays fetch start until after
  // layout + intersection check, and loses the network queue to eager
  // requests that started sooner.
  const HERO_START = eager ? 60 : 1150;
  const HERO_DURATION = eager ? 700 : 900;
  const BELOW_START = 1150;
  const BELOW_DURATION = 500;
  const timers = [];

  btn.addEventListener('click', () => {
    timers.forEach(clearTimeout);
    timers.length = 0;
    btn.disabled = true;
    heroBar.style.transition = 'none';
    heroBar.style.width = '0%';
    belowBar.style.transition = 'none';
    belowBar.style.width = '0%';
    heroTime.textContent = '';
    status.textContent = 'Page starts loading…';

    const scale = PRM ? 0 : 1;

    timers.push(setTimeout(() => {
      status.textContent = eager
        ? 'Hero request sent immediately, high priority.'
        : 'Waiting for layout + intersection check before the hero request starts…';
    }, 20 * scale));

    timers.push(setTimeout(() => {
      heroBar.style.transition = `width ${HERO_DURATION * scale}ms linear`;
      heroBar.style.width = '100%';
      if (!eager) status.textContent = 'Hero request finally starts, behind the queue.';
    }, HERO_START * scale));

    timers.push(setTimeout(() => {
      const lcpSeconds = ((HERO_START + HERO_DURATION) / 1000).toFixed(2);
      heroTime.textContent = lcpSeconds + 's: LCP';
      status.textContent = `LCP fires at ${lcpSeconds}s.`;
    }, (HERO_START + HERO_DURATION) * scale));

    timers.push(setTimeout(() => {
      belowBar.style.transition = `width ${BELOW_DURATION * scale}ms linear`;
      belowBar.style.width = '100%';
    }, BELOW_START * scale));

    const doneAt = Math.max(HERO_START + HERO_DURATION, BELOW_START + BELOW_DURATION) * scale + 100;
    timers.push(setTimeout(() => {
      btn.disabled = false;
    }, doneAt));
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
