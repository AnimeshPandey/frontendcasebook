import { wireToggleDemo, PRM } from './_demo-utils.js';
const BTN = 'min-height:36px;padding:4px 10px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const WAIT = 12;
const STEPS = ['Preparing clips', 'Rendering frames', 'Mixing audio', 'Writing the file'];
const NOTES = ['Trim the intro', 'Fix the caption typo', 'Swap the end card', 'Add chapter markers'];

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const token = (vp._run = Symbol('run'));
  let started = 0;
  let blocked = 0;
  let doneWhile = 0;
  vp.innerHTML = `
    <style>@keyframes cbk-spin{to{transform:rotate(360deg)}}</style>
    <div class="dk-relative dk-min-h-230 dk-p-10 dk-border dk-r-8 dk-fs-13 dk-overflow-hidden" data-app>
      <div class="dk-flex dk-between dk-gap-8 dk-items-center"><strong>Launch video</strong><button class="dk-btn" type="button" data-export>Export video</button></div>
      <ul class="dk-list-none dk-m-t8 dk-p-0">${NOTES.map((n, i) => `<li class="dk-p-4-0 dk-border-t"><label class="dk-flex dk-gap-8 dk-items-center" style="min-height:44px;"><input type="checkbox" data-note="${i}"> ${n}</label></li>`).join('')}</ul>
      <div data-layer></div>
    </div>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-timer aria-hidden="true"></div>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;
  const $ = (s) => vp.querySelector(s);
  const out = $('[data-out]');
  const timer = $('[data-timer]');
  const layer = $('[data-layer]');
  vp.querySelectorAll('[data-note]').forEach((c) => c.addEventListener('change', () => { if (started && c.checked) doneWhile += 1; }));

  const tick = () => {
    if (vp._run !== token || !started) return;
    const t = Math.min(WAIT, (performance.now() - started) / 1000);
    const step = Math.min(STEPS.length - 1, Math.floor((t / WAIT) * STEPS.length));
    if (fixed) {
      layer.querySelector('[data-step]').textContent = `${STEPS[step]}, step ${step + 1} of ${STEPS.length} · about ${Math.ceil(WAIT - t)} s left`;
      layer.querySelector('[data-fill]').style.width = `${(t / WAIT) * 100}%`;
    }
    timer.innerHTML = fixed
      ? `Waited ${t.toFixed(1)} s. Tasks done while waiting: <strong class="dk-ok">${doneWhile}</strong>.`
      : `Waited <strong class="${t > 10 ? 'dk-bad' : 'dk-c-inherit'}">${t.toFixed(1)} s</strong> with no estimate. Clicks the modal blocked: <strong class="${blocked ? 'dk-bad' : 'dk-c-inherit'}">${blocked}</strong>.`;
    if (t >= WAIT) {
      started = 0;
      layer.innerHTML = fixed
        ? `<div class="dk-absolute dk-right-8 dk-bottom-8 dk-left-8 dk-p-8-10 dk-border-1-solid-ok dk-r-8 dk-bg">Export ready. <button type="button" style="${BTN}min-height:44px;">Download</button></div>`
        : '';
      out.innerHTML = fixed
        ? `The export finished in the background. You did <strong class="dk-ok">${doneWhile} ${doneWhile === 1 ? 'task' : 'tasks'}</strong> while it ran.`
        : `The export finished after ${WAIT} s with no estimate, and the modal blocked <strong class="${blocked ? 'dk-bad' : 'dk-c-inherit'}">${blocked} ${blocked === 1 ? 'click' : 'clicks'}</strong>.`;
      return;
    }
    setTimeout(tick, 100);
  };

  $('[data-export]').addEventListener('click', () => {
    if (started) return;
    started = performance.now();
    blocked = 0;
    doneWhile = 0;
    layer.innerHTML = fixed
      ? `<div class="dk-absolute dk-right-8 dk-bottom-8 dk-left-8 dk-p-8-10 dk-border dk-r-8 dk-bg">
          <div class="dk-fs-12" data-step></div>
          <div class="dk-h-6 dk-mt-4 dk-r-3 dk-bg-border dk-overflow-hidden" aria-hidden="true"><div class="dk-h-full dk-w-0 dk-bg-ok" data-fill></div></div>
        </div>`
      : `<div class="dk-absolute dk-inset-0 dk-flex dk-col dk-items-center dk-justify-center dk-gap-10 dk-bg-color-mix-in-oklab-ink-85pct-transparent dk-c-bg" data-modal role="dialog" aria-modal="true" aria-label="Exporting">
          <span class="dk-w-28 dk-h-28 dk-r-full dk-border-3-solid-color-mix-in-oklab-currentcolor-30pct-tran dk-border-top-color-currentcolor" aria-hidden="true" style="${PRM ? '':'animation:cbk-spin .9s linear infinite;'};"></span>
          <span>Exporting…</span>
        </div>`;
    layer.querySelector('[data-modal]')?.addEventListener('click', () => { blocked += 1; });
    out.textContent = fixed ? 'Export started. The app stays usable while it runs.' : 'Exporting. The modal blocks the app until it finishes.';
    tick();
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
