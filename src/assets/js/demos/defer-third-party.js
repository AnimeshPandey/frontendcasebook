import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TASK_MS = 200;
const TASKS = 3;

const busy = (ms) => { const end = performance.now() + ms; while (performance.now() < end) { /* the widget's startup work */ } };

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const timers = new Set();
  teardown = () => timers.forEach(clearTimeout);
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-reload style="${BTN}font-weight:600;">Reload the page</button>
    </div>
    <div style="position:relative;margin-top:10px;padding:12px 12px 64px;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-bg);">
      <label style="display:block;font-size:12.5px;color:var(--casebook-ink-muted);">Search products
        <input data-search type="search" autocomplete="off" style="display:block;box-sizing:border-box;width:100%;margin-top:4px;padding:8px;font:inherit;font-size:16px;border:1px solid var(--casebook-border);border-radius:8px;background:var(--casebook-bg);color:var(--casebook-ink);">
      </label>
      <p data-load style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);">Page loaded.</p>
      <button type="button" data-chat aria-label="Chat with support" style="position:absolute;inset-inline-end:12px;bottom:12px;width:44px;height:44px;border-radius:50%;border:0;background:#2F6FDE;color:#fff;font-size:18px;cursor:pointer;">💬</button>
    </div>
    <p data-wait role="status" style="margin:8px 0 0;font-size:13px;color:var(--casebook-ink);">Type into the search box to measure input delay.</p>`;

  const $ = (s) => vp.querySelector(s);
  let worst = 0;
  let booted = false;

  const boot = (done) => {
    let i = 0;
    const step = () => {
      busy(TASK_MS);
      i++;
      $('[data-load]').textContent = `Chat widget startup: long task ${i} of ${TASKS} (${TASK_MS} ms each).`;
      if (i < TASKS) later(step, 0);
      else { booted = true; done?.(); }
    };
    later(step, 0);
  };

  $('[data-search]').addEventListener('keydown', (e) => {
    const wait = Math.max(0, performance.now() - e.timeStamp);
    worst = Math.max(worst, wait);
    const out = $('[data-wait]');
    out.innerHTML = `Your last keystroke waited <strong style="color:${wait > 100 ? BAD : OK};">${Math.round(wait)} ms</strong> before the page could respond. Worst so far: ${Math.round(worst)} ms.`;
  });

  $('[data-reload]').addEventListener('click', () => {
    timers.forEach(clearTimeout);
    worst = 0;
    booted = false;
    $('[data-search]').value = '';
    $('[data-search]').focus();
    $('[data-wait]').textContent = 'Type now.';
    if (mode === 'broken') {
      $('[data-load]').textContent = 'Chat widget script running…';
      later(() => boot(() => { $('[data-load]').textContent = `Chat widget ready after ${TASKS * TASK_MS} ms of main-thread work. Nobody opened it.`; }), 150);
    } else {
      $('[data-load]').textContent = 'Page loaded. The chat bubble is a facade: no widget code has run.';
    }
  });

  $('[data-chat]').addEventListener('click', () => {
    if (mode === 'broken' || booted) { $('[data-load]').textContent = 'Chat opened.'; return; }
    $('[data-load]').textContent = 'Loading the chat widget because you asked for it…';
    boot(() => { $('[data-load]').textContent = 'Chat opened. Only you paid for the widget.'; });
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
