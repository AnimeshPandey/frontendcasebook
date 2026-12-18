import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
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
    <div data-app style="position:relative;min-height:230px;padding:10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:13px;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;"><strong>Launch video</strong><button type="button" data-export style="${BTN}font-weight:600;">Export video</button></div>
      <ul style="list-style:none;margin:8px 0 0;padding:0;">${NOTES.map((n, i) => `<li style="padding:4px 0;border-top:1px solid var(--casebook-border);"><label style="display:flex;gap:8px;align-items:center;min-height:44px;"><input type="checkbox" data-note="${i}"> ${n}</label></li>`).join('')}</ul>
      <div data-layer></div>
    </div>
    <div data-timer aria-hidden="true" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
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
      ? `Waited ${t.toFixed(1)} s. Tasks done while waiting: <strong style="color:${OK};">${doneWhile}</strong>.`
      : `Waited <strong style="color:${t > 10 ? BAD : 'inherit'};">${t.toFixed(1)} s</strong> with no estimate. Clicks the modal blocked: <strong style="color:${blocked ? BAD : 'inherit'};">${blocked}</strong>.`;
    if (t >= WAIT) {
      started = 0;
      layer.innerHTML = fixed
        ? `<div style="position:absolute;right:8px;bottom:8px;left:8px;padding:8px 10px;border:1px solid ${OK};border-radius:8px;background:var(--casebook-bg);">Export ready. <button type="button" style="${BTN}min-height:44px;">Download</button></div>`
        : '';
      out.innerHTML = fixed
        ? `The export finished in the background. You did <strong style="color:${OK};">${doneWhile} ${doneWhile === 1 ? 'task' : 'tasks'}</strong> while it ran.`
        : `The export finished after ${WAIT} s with no estimate, and the modal blocked <strong style="color:${blocked ? BAD : 'inherit'};">${blocked} ${blocked === 1 ? 'click' : 'clicks'}</strong>.`;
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
      ? `<div style="position:absolute;right:8px;bottom:8px;left:8px;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;background:var(--casebook-bg);">
          <div data-step style="font-size:12px;"></div>
          <div aria-hidden="true" style="height:6px;margin-top:4px;border-radius:3px;background:var(--casebook-border);overflow:hidden;"><div data-fill style="height:100%;width:0;background:${OK};"></div></div>
        </div>`
      : `<div data-modal role="dialog" aria-modal="true" aria-label="Exporting" style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:color-mix(in oklab,var(--casebook-ink) 85%,transparent);color:var(--casebook-bg);">
          <span aria-hidden="true" style="width:28px;height:28px;border-radius:50%;border:3px solid color-mix(in oklab,currentColor 30%,transparent);border-top-color:currentColor;${PRM ? '' : 'animation:cbk-spin .9s linear infinite;'}"></span>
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
