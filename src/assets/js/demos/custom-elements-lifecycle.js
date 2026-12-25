import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const TILE = 'padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;';
const SYMBOLS = ['ABC', 'XYZ', 'QRS'];

const timers = new Map();
let requests = 0;
let orphanRequests = 0;

class Ticker extends HTMLElement {
  ticks = [];
  start() {
    if (!this.firstChild) {
      this.style.cssText = 'display:flex;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:13px;color:var(--casebook-ink);';
      this.innerHTML = `<strong>${this.getAttribute('symbol')}</strong><span data-p>100.00</span><span class="dk-muted" data-rate>0 ticks/s</span>`;
    }
    const id = setInterval(() => this.tick(), 1000);
    timers.set(id, this);
    return id;
  }
  tick() {
    requests++;
    if (!this.isConnected) { orphanRequests++; return; }
    const p = this.querySelector('[data-p]');
    p.textContent = (Number(p.textContent) + (Math.random() - 0.5)).toFixed(2);
    this.ticks.push(performance.now());
  }
  rate() {
    const now = performance.now();
    this.ticks = this.ticks.filter((t) => now - t < 3000);
    return this.ticks.length / 3;
  }
}

class LeakyTicker extends Ticker {
  connectedCallback() { this.id = this.start(); }
}

class CleanTicker extends Ticker {
  connectedCallback() { this.id = this.start(); }
  disconnectedCallback() { clearInterval(this.id); timers.delete(this.id); }
}

if (!customElements.get('cb-ticker-leaky')) customElements.define('cb-ticker-leaky', LeakyTicker);
if (!customElements.get('cb-ticker-clean')) customElements.define('cb-ticker-clean', CleanTicker);

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  timers.forEach((_, id) => clearInterval(id));
  timers.clear();
  requests = 0;
  orphanRequests = 0;
  const tag = mode === 'broken' ? 'cb-ticker-leaky' : 'cb-ticker-clean';

  vp.innerHTML = `
    <div class="dk-flex dk-wrap dk-gap-8">
      <button class="dk-btn" type="button" data-move>Move to bottom</button>
      <button class="dk-btn" type="button" data-remove>Remove top ticker</button>
      <button class="dk-btn" type="button" data-reset>Reset</button>
    </div>
    <div class="dk-grid dk-gap-6 dk-mt-10" data-list></div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px;margin-top:10px;font-size:12px;">
      <div style="${TILE}"><div class="dk-muted">Timers running</div><div class="dk-fs-16 dk-fw-700" data-timers>-</div></div>
      <div style="${TILE}"><div class="dk-muted">Requests sent</div><div class="dk-fs-16 dk-fw-700" data-req>-</div></div>
      <div style="${TILE}"><div class="dk-muted">From removed tickers</div><div class="dk-fs-16 dk-fw-700" data-orphan>-</div></div>
    </div>
    <p data-status role="status" style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);">Each ticker should tick once a second.</p>`;

  const $ = (s) => vp.querySelector(s);
  const list = $('[data-list]');
  const fill = () => {
    timers.forEach((_, id) => clearInterval(id));
    timers.clear();
    requests = 0;
    orphanRequests = 0;
    list.innerHTML = SYMBOLS.map((s) => `<${tag} symbol="${s}"></${tag}>`).join('');
  };
  fill();

  const paint = () => {
    list.querySelectorAll(tag).forEach((t) => {
      const r = t.rate();
      const out = t.querySelector('[data-rate]');
      out.textContent = `${r.toFixed(1)} ticks/s`;
      out.style.color = r > 1.4 ? BAD : 'var(--casebook-ink-muted)'; if (r > 1.4) out.dataset.mark = 'bad'; else delete out.dataset.mark;
    });
    const expected = list.querySelectorAll(tag).length;
    $('[data-timers]').textContent = `${timers.size} for ${expected} ticker${expected === 1 ? '' : 's'}`;
    $('[data-timers]').style.color = timers.size > expected ? BAD : OK; $('[data-timers]').dataset.mark = timers.size > expected ? 'bad' : 'ok';
    $('[data-req]').textContent = String(requests);
    $('[data-orphan]').textContent = String(orphanRequests);
    $('[data-orphan]').style.color = orphanRequests ? BAD : OK; $('[data-orphan]').dataset.mark = orphanRequests ? 'bad' : 'ok';
  };
  const ui = setInterval(paint, 500);
  teardown = () => { clearInterval(ui); timers.forEach((_, id) => clearInterval(id)); timers.clear(); };

  $('[data-move]').addEventListener('click', () => {
    if (!list.firstElementChild) return;
    list.appendChild(list.firstElementChild);
    $('[data-status]').textContent = 'Moved: disconnectedCallback, then connectedCallback.';
    paint();
  });
  $('[data-remove]').addEventListener('click', () => {
    list.firstElementChild?.remove();
    $('[data-status]').textContent = 'Removed: disconnectedCallback ran.';
    paint();
  });
  $('[data-reset]').addEventListener('click', () => { fill(); paint(); });
  paint();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
