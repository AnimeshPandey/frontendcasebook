/**
 * demos/feature-flag-ui-flicker.js
 * Export: initDemo(root)
 * Broken: "Simulate page load" paints the default article layout first, then
 *         after a delay (simulating an async flag fetch that resolves after
 *         first paint) inserts a promo banner above the paragraph — the
 *         paragraph's actual on-screen movement is measured from the DOM,
 *         not a hardcoded number, and shown as the shift amount.
 * Fixed:  the flag is already resolved before the first render, so the
 *         banner is part of the very first frame — nothing moves because
 *         there's nothing to insert after paint.
 * The "flag fetch" is simulated client-side (no real network — this
 * project has no backend to poll); the layout-shift measurement itself is
 * real DOM geometry, read the same way the browser's own Layout Instability
 * API would.
 */

import { PRM } from './_demo-utils.js';

function articleMarkup(withBannerNow) {
  return `
    <div class="dk-p-6-4">
      <div class="dk-border dk-r-8 dk-p-14 dk-bg dk-max-w-420" id="cbk-ffl-page">
        <div id="cbk-ffl-banner-slot"></div>
        <h3 class="dk-m-b6 dk-fs-14">Q3 Release Notes</h3>
        <p class="dk-m-0 dk-fs-12-5 dk-lh-16 dk-muted" id="cbk-ffl-para">
          This section is what the reader is looking at. If a banner is inserted above it later, this paragraph, and everything below it, moves down by exactly the banner's height.
        </p>
      </div>
      <div class="dk-flex dk-gap-10 dk-items-center dk-wrap dk-mt-12">
        <button id="cbk-ffl-run" type="button" style="padding:7px 14px;background:var(--casebook-accent);color:var(--casebook-accent-contrast);border:none;border-radius:6px;font-size:12px;cursor:pointer;min-height:36px;">
          Simulate page load
        </button>
        <span class="dk-fs-11-5 dk-faint" id="cbk-ffl-status">${withBannerNow ? 'Flag resolved before paint: 0px shift' : 'Click to run'}</span>
      </div>
    </div>`;
}

const BANNER_HTML = `<div class="dk-bg-color-mix-in-srgb-accent-18pct-surface-2 dk-border-1-solid-accent dk-r-6 dk-p-8-10 dk-mb-10 dk-fs-11-5" id="cbk-ffl-banner">
  New pricing is here: <strong>see what changed</strong>
</div>`;

function setupBroken(vp) {
  vp.innerHTML = articleMarkup(false);
  const btn = vp.querySelector('#cbk-ffl-run');
  const status = vp.querySelector('#cbk-ffl-status');
  const slot = vp.querySelector('#cbk-ffl-banner-slot');
  const para = vp.querySelector('#cbk-ffl-para');
  if (!btn) return;

  btn.addEventListener('click', () => {
    // Reset to the pre-flag layout every run.
    slot.innerHTML = '';
    status.textContent = 'Painted default layout: fetching flag…';
    const before = para.getBoundingClientRect().top;

    const insert = () => {
      slot.innerHTML = BANNER_HTML;
      const after = para.getBoundingClientRect().top;
      const shift = Math.round(after - before);
      status.textContent = `Flag arrived after paint: layout shifted ${shift}px under the reader`;
      status.style.color = 'var(--casebook-critical)'; status.dataset.mark = 'bad';
      const banner = vp.querySelector('#cbk-ffl-banner');
      if (banner && !PRM) {
        banner.animate(
          [{ backgroundColor: 'color-mix(in srgb, var(--casebook-critical) 35%, var(--casebook-surface-2))' }, { backgroundColor: 'color-mix(in srgb, var(--casebook-accent) 18%, var(--casebook-surface-2))' }],
          { duration: 900, easing: 'ease-out' }
        );
      }
    };
    status.style.color = 'var(--casebook-ink-faint)'; delete status.dataset.mark;
    setTimeout(insert, PRM ? 50 : 700);
  });
}

function setupFixed(vp) {
  vp.innerHTML = articleMarkup(true);
  const btn = vp.querySelector('#cbk-ffl-run');
  const status = vp.querySelector('#cbk-ffl-status');
  const slot = vp.querySelector('#cbk-ffl-banner-slot');
  if (!btn) return;

  // Banner is already present — the flag resolved before this ever rendered.
  slot.innerHTML = BANNER_HTML;

  btn.addEventListener('click', () => {
    status.textContent = 'Flag resolved before paint: 0px shift';
    status.style.color = 'var(--casebook-ink-faint)'; delete status.dataset.mark;
  });
}

export function initDemo(root) {
  const viewport = root.querySelector('#demo-viewport, .case-demo__viewport');
  const stateLabel = root.querySelector('.case-demo__state-label');
  const brokenBtn = root.querySelector('[data-demo-state="broken"]');
  const fixedBtn = root.querySelector('[data-demo-state="fixed"]');

  function render(state) {
    if (viewport) {
      if (state === 'broken') setupBroken(viewport);
      else setupFixed(viewport);
    }
    if (stateLabel) {
      const lbl = state === 'broken' ? brokenBtn : fixedBtn;
      if (lbl) stateLabel.textContent = 'Showing: ' + lbl.textContent.trim();
    }
    if (brokenBtn) brokenBtn.setAttribute('aria-pressed', state === 'broken' ? 'true' : 'false');
    if (fixedBtn) fixedBtn.setAttribute('aria-pressed', state === 'fixed' ? 'true' : 'false');
  }

  if (brokenBtn) brokenBtn.addEventListener('click', () => render('broken'));
  if (fixedBtn) fixedBtn.addEventListener('click', () => render('fixed'));
  render(root.dataset.start || 'fixed');
}
