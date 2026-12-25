import { wireToggleDemo } from './_demo-utils.js';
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
    <div class="dk-flex dk-wrap dk-gap-8">
      <button class="dk-btn" type="button" data-reload>Reload the page</button>
    </div>
    <div class="dk-relative dk-mt-10 dk-p-12-12-64 dk-border dk-r-10 dk-bg">
      <label class="dk-block dk-fs-12-5 dk-muted">Search products
        <input class="dk-block dk-border-box dk-w-full dk-mt-4 dk-p-8 dk-font-inherit dk-fs-16 dk-border dk-r-8 dk-bg dk-ink" data-search type="search" autocomplete="off">
      </label>
      <p class="dk-m-t8 dk-fs-12-5 dk-muted" data-load>Page loaded.</p>
      <button type="button" data-chat aria-label="Chat with support" style="position:absolute;inset-inline-end:12px;bottom:12px;width:44px;height:44px;border-radius:50%;border:0;background:var(--casebook-accent);color:var(--casebook-accent-contrast);font-size:18px;cursor:pointer;">💬</button>
    </div>
    <p class="dk-m-t8 dk-fs-13 dk-ink" data-wait role="status">Type into the search box to measure input delay.</p>`;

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
    out.innerHTML = `Your last keystroke waited <strong class="${wait > 100 ? 'dk-bad' : 'dk-ok'}">${Math.round(wait)} ms</strong> before the page could respond. Worst so far: ${Math.round(worst)} ms.`;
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
