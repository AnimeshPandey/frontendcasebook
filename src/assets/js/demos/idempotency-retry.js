import { wireToggleDemo } from './_demo-utils.js';

const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';
const PANEL = 'padding:10px 12px;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-surface-2);';
const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const TIMEOUT = 1000;
const HOP = 100;

let teardown = null;

const uuid = () => crypto.randomUUID?.() ?? `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;

function setup(vp, mode) {
  teardown?.();
  const timers = new Set();
  const ac = new AbortController();
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); timers.clear(); };
  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const wait = (ms) => new Promise((r) => later(ms, r));
  const fixed = mode === 'fixed';
  let orderNo = 1000;
  const orders = [];
  const keys = new Map();
  let confirmations = 0;

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;font-size:13px;color:var(--casebook-ink);">
      <button type="button" data-place style="${BTN}font-weight:600;">Place order · $42.00</button>
      <label style="display:flex;gap:6px;align-items:center;"><input type="checkbox" data-lose checked> Lose the first response</label>
      <label style="display:flex;gap:6px;align-items:center;"><input type="checkbox" data-slow> Slow server (2.5 s)</label>
      <button type="button" data-reset style="${BTN}">Reset</button>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:10px;margin-top:10px;">
      <div style="${PANEL}">
        <div style="font-size:12.5px;font-weight:600;margin-bottom:6px;color:var(--casebook-ink);">App (client log)</div>
        <ol data-log style="margin:0;padding-left:18px;${MONO}color:var(--casebook-ink-muted);min-height:120px;"></ol>
      </div>
      <div style="${PANEL}">
        <div style="font-size:12.5px;font-weight:600;margin-bottom:6px;color:var(--casebook-ink);">Server (orders created)</div>
        <ul data-orders style="margin:0;padding-left:18px;${MONO}color:var(--casebook-ink-muted);min-height:120px;"></ul>
      </div>
    </div>
    <p data-result role="status" style="margin:10px 0 0;font-size:13.5px;color:var(--casebook-ink);"></p>`;

  const placeBtn = vp.querySelector('[data-place]');
  const lose = vp.querySelector('[data-lose]');
  const slow = vp.querySelector('[data-slow]');
  const logEl = vp.querySelector('[data-log]');
  const ordersEl = vp.querySelector('[data-orders]');
  const result = vp.querySelector('[data-result]');

  const log = (t0, text, color) => {
    const li = document.createElement('li');
    li.textContent = `+${((performance.now() - t0) / 1000).toFixed(1)} s ${text}`;
    if (color) li.style.color = color;
    logEl.append(li);
  };

  const report = () => {
    ordersEl.innerHTML = orders.map((o) => `<li>#${o.id} · $42.00${o.key ? ` · key ${o.key.slice(0, 8)}…` : ''}</li>`).join('') || '<li style="list-style:none;margin-left:-18px;">None yet</li>';
    if (!confirmations && !orders.length) { result.textContent = ''; return; }
    const extra = orders.length > confirmations;
    result.innerHTML = `Confirmations shown: <strong>${confirmations}</strong>. Orders charged on the server: <strong style="color:${extra || orders.length > 1 ? BAD : OK};">${orders.length}</strong>.${orders.length > 1 ? ' The customer paid more than once.' : ''}`;
  };

  const serverReceive = (key) => {
    if (fixed) {
      const hit = keys.get(key);
      if (hit?.status === 'processing') return Promise.resolve({ status: 409 });
      if (hit?.status === 'done') return Promise.resolve({ ...hit.response, status: 200, replay: true });
      keys.set(key, { status: 'processing' });
    }
    return new Promise((resolve) => later(slow.checked ? 2500 : 700, () => {
      const order = { id: ++orderNo, key };
      orders.push(order);
      const response = { status: 201, id: order.id };
      if (fixed) keys.set(key, { status: 'done', response });
      report();
      resolve(response);
    }));
  };

  const request = (attempt, key) => new Promise((resolve) => {
    const lost = lose.checked && attempt === 1;
    let settled = false;
    later(TIMEOUT, () => { if (!settled) { settled = true; resolve({ timeout: true }); } });
    later(HOP, () => serverReceive(key).then((r) => later(HOP, () => {
      if (lost || settled) return;
      settled = true;
      resolve(r);
    })));
  });

  const place = async () => {
    const t0 = performance.now();
    const key = fixed ? uuid() : null;
    if (fixed) placeBtn.disabled = true;
    let placed = false;
    for (let attempt = 1; attempt <= 5; attempt++) {
      log(t0, `attempt ${attempt}: POST /orders${key ? ` · Idempotency-Key ${key.slice(0, 8)}…` : ''}`);
      const r = await request(attempt, key);
      if (r.timeout) {
        log(t0, `attempt ${attempt}: no response in ${TIMEOUT / 1000} s, retrying`);
        await wait(300 * attempt);
        continue;
      }
      if (r.status === 409) {
        log(t0, `attempt ${attempt}: 409 still processing this key, retrying`);
        await wait(600);
        continue;
      }
      log(t0, `attempt ${attempt}: ${r.status} ${r.replay ? 'original response replayed' : 'Created'}, order #${r.id}`, OK);
      confirmations++;
      placed = true;
      report();
      break;
    }
    if (!placed) log(t0, 'gave up after 5 attempts: "Couldn\'t place your order"', BAD);
    placeBtn.disabled = false;
  };

  placeBtn.addEventListener('click', place, { signal: ac.signal });
  vp.querySelector('[data-reset]').addEventListener('click', () => {
    timers.forEach(clearTimeout);
    timers.clear();
    orders.length = 0;
    keys.clear();
    confirmations = 0;
    logEl.replaceChildren();
    placeBtn.disabled = false;
    report();
  }, { signal: ac.signal });
  report();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
