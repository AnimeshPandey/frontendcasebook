import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const CARDS = 30;
const LOAD_MS = 250;

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  const observers = [];
  let raf = 0;
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); observers.forEach((o) => o.disconnect()); cancelAnimationFrame(raf); };

  vp.innerHTML = `
    <div class="dk-flex dk-wrap dk-gap-8">
      <button class="dk-btn" type="button" data-auto>Scroll to the end for me</button>
    </div>
    <div class="dk-mt-10 dk-h-240 dk-overflow-auto dk-border dk-r-10 dk-p-8 dk-bg" data-scroller tabindex="0" aria-label="Product sections">
      ${Array.from({ length: CARDS }, (_, i) => `<div class="dk-h-72 dk-mb-8 dk-p-8-10 dk-border-box dk-border dk-r-8 dk-fs-13 dk-muted" data-card="${i + 1}">Section ${i + 1}</div>`).join('')}
    </div>
    <div class="dk-grid dk-cols-repeat-auto-fit-minmax-110-1fr dk-gap-6 dk-mt-8 dk-fs-12">
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Checks run</div><div class="dk-fs-16 dk-fw-700" data-checks>0</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Sections loaded</div><div class="dk-fs-16 dk-fw-700" data-loaded>0</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Seen while blank</div><div class="dk-fs-16 dk-fw-700" data-blank>0</div></div>
    </div>`;

  const $ = (s) => vp.querySelector(s);
  const scroller = $('[data-scroller]');
  const cards = [...vp.querySelectorAll('[data-card]')];
  const loaded = new Set();
  const blank = new Set();
  let checks = 0;

  const paint = () => {
    $('[data-checks]').textContent = checks.toLocaleString();
    $('[data-checks]').style.color = checks > 200 ? BAD : OK; $('[data-checks]').dataset.mark = checks > 200 ? 'bad' : 'ok';
    $('[data-loaded]').textContent = `${loaded.size} of ${CARDS}`;
    $('[data-blank]').textContent = String(blank.size);
    $('[data-blank]').style.color = blank.size ? BAD : OK; $('[data-blank]').dataset.mark = blank.size ? 'bad' : 'ok';
  };

  const load = (card) => {
    if (loaded.has(card)) return;
    loaded.add(card);
    card.textContent = `Section ${card.dataset.card}: loading…`;
    const id = setTimeout(() => {
      timers.delete(id);
      card.innerHTML = `<strong class="dk-ink">Section ${card.dataset.card}</strong><br>Reviews, 4.${card.dataset.card % 10} out of 5`;
      card.dataset.ready = '1';
    }, LOAD_MS);
    timers.add(id);
    paint();
  };

  // Instrumentation only: counts sections that were half visible before their content arrived.
  const watch = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting && !e.target.dataset.ready) { blank.add(e.target); paint(); } });
  }, { root: scroller, threshold: 0.5 });
  cards.forEach((c) => watch.observe(c));
  observers.push(watch);

  if (mode === 'broken') {
    const check = () => {
      const box = scroller.getBoundingClientRect();
      cards.forEach((c) => {
        checks++;
        const r = c.getBoundingClientRect();
        if (r.bottom > box.top && r.top < box.bottom) load(c);
      });
      paint();
    };
    scroller.addEventListener('scroll', check, { signal: ac.signal, passive: true });
    check();
  } else {
    const io = new IntersectionObserver((entries, obs) => {
      checks++;
      entries.forEach((e) => { if (e.isIntersecting) { obs.unobserve(e.target); load(e.target); } });
      paint();
    }, { root: scroller, rootMargin: '300px 0px' });
    cards.forEach((c) => io.observe(c));
    observers.push(io);
  }

  $('[data-auto]').addEventListener('click', () => {
    cancelAnimationFrame(raf);
    const end = scroller.scrollHeight - scroller.clientHeight;
    if (PRM) { scroller.scrollTop = end; return; }
    const from = scroller.scrollTop;
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 1600);
      scroller.scrollTop = from + (end - from) * k;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }, { signal: ac.signal });
  paint();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
