import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const CARDS = 30;
const LOAD_MS = 250;
const TILE = 'padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;';

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  const observers = [];
  let raf = 0;
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); observers.forEach((o) => o.disconnect()); cancelAnimationFrame(raf); };

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-auto style="${BTN}font-weight:600;">Scroll to the end for me</button>
    </div>
    <div data-scroller tabindex="0" aria-label="Product sections" style="margin-top:10px;height:240px;overflow:auto;border:1px solid var(--casebook-border);border-radius:10px;padding:8px;background:var(--casebook-bg);">
      ${Array.from({ length: CARDS }, (_, i) => `<div data-card="${i + 1}" style="height:72px;margin-bottom:8px;padding:8px 10px;box-sizing:border-box;border:1px solid var(--casebook-border);border-radius:8px;font-size:13px;color:var(--casebook-ink-muted);">Section ${i + 1}</div>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Checks run</div><div data-checks style="font-size:16px;font-weight:700;">0</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Sections loaded</div><div data-loaded style="font-size:16px;font-weight:700;">0</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Seen while blank</div><div data-blank style="font-size:16px;font-weight:700;">0</div></div>
    </div>`;

  const $ = (s) => vp.querySelector(s);
  const scroller = $('[data-scroller]');
  const cards = [...vp.querySelectorAll('[data-card]')];
  const loaded = new Set();
  const blank = new Set();
  let checks = 0;

  const paint = () => {
    $('[data-checks]').textContent = checks.toLocaleString();
    $('[data-checks]').style.color = checks > 200 ? BAD : OK;
    $('[data-loaded]').textContent = `${loaded.size} of ${CARDS}`;
    $('[data-blank]').textContent = String(blank.size);
    $('[data-blank]').style.color = blank.size ? BAD : OK;
  };

  const load = (card) => {
    if (loaded.has(card)) return;
    loaded.add(card);
    card.textContent = `Section ${card.dataset.card}: loading…`;
    const id = setTimeout(() => {
      timers.delete(id);
      card.innerHTML = `<strong style="color:var(--casebook-ink);">Section ${card.dataset.card}</strong><br>Reviews, 4.${card.dataset.card % 10} out of 5`;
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
