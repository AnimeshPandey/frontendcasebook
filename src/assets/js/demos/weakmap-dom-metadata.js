const ROWS = 400;
const PAYLOAD = 256;
const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  host.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
      <button type="button" data-render style="${BTN}font-weight:600;">Re-render both lists 10 times</button>
      <button type="button" data-gc style="${BTN}">Make garbage to invite a GC</button>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:10px;">
      ${['map', 'weak'].map((k) => `
        <div data-side="${k}" style="padding:10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12.5px;color:var(--casebook-ink);">
          <div style="font-weight:700;margin-bottom:6px;"><code>${k === 'map' ? 'new Map()' : 'new WeakMap()'}</code></div>
          <div data-out></div>
          <div data-rows hidden></div>
        </div>`).join('')}
    </div>
    <p data-status role="status" style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);"></p>`;

  const strong = new Map();
  const weak = new WeakMap();
  const collected = { map: 0, weak: 0 };
  const reg = {
    map: new FinalizationRegistry(() => { collected.map++; show(); }),
    weak: new FinalizationRegistry(() => { collected.weak++; show(); }),
  };
  const made = { map: 0, weak: 0 };
  const side = (k) => host.querySelector(`[data-side="${k}"]`);

  const render = (k) => {
    const rows = side(k).querySelector('[data-rows]');
    const els = [];
    for (let i = 0; i < ROWS; i++) {
      const el = document.createElement('li');
      el.textContent = `Row ${i}`;
      const meta = { tooltip: `Details for row ${i}`, el, payload: new Float64Array(PAYLOAD) };
      if (k === 'map') strong.set(el, meta); else weak.set(el, meta);
      reg[k].register(el, null);
      els.push(el);
    }
    rows.replaceChildren(...els);
    made[k] += ROWS;
  };

  const line = (label, value, ok) => `<div style="display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px solid var(--casebook-border);"><span style="color:var(--casebook-ink-muted);">${label}</span><strong style="text-align:right;color:${ok === undefined ? 'var(--casebook-ink)' : ok ? OK : BAD};">${value}</strong></div>`;

  function show() {
    let detached = 0;
    strong.forEach((_, el) => { if (!el.isConnected) detached++; });
    const removed = (k) => Math.max(0, made[k] - ROWS);
    side('map').querySelector('[data-out]').innerHTML =
      line('Rows in the page', ROWS) +
      line('Entries it still holds', strong.size.toLocaleString(), strong.size <= ROWS) +
      line('Held for removed rows', detached.toLocaleString(), !detached) +
      line('Metadata kept alive', `${((strong.size * PAYLOAD * 8) / 1048576).toFixed(1)} MB`, strong.size <= ROWS) +
      line('Removed rows collected', `${collected.map.toLocaleString()} of ${removed('map').toLocaleString()}`, !removed('map'));
    side('weak').querySelector('[data-out]').innerHTML =
      line('Rows in the page', ROWS) +
      line('Entries it still holds', 'Can\'t be listed') +
      line('Held for removed rows', 'None by this map', true) +
      line('Metadata kept alive', 'Only for live rows', true) +
      line('Removed rows collected', `${collected.weak.toLocaleString()} of ${removed('weak').toLocaleString()}`, removed('weak') ? collected.weak > 0 : undefined);
  }

  host.querySelector('[data-render]').addEventListener('click', () => {
    for (let n = 0; n < 10; n++) { render('map'); render('weak'); }
    host.querySelector('[data-status]').textContent = 'The engine decides when to collect. The WeakMap count can stay at 0 for a while; the Map count can never move, because the Map still points at every row.';
    show();
  });
  host.querySelector('[data-gc]').addEventListener('click', () => {
    let keep = 0;
    for (let i = 0; i < 12; i++) keep += new Uint8Array(8 * 1048576).fill(i)[i];
    host.dataset.sink = String(keep);
    host.querySelector('[data-status]').textContent = `Allocated and dropped ${12 * 8} MB of buffers. Collection still happens on the engine's schedule, so check again in a moment.`;
    setTimeout(show, 1500);
  });
  render('map');
  render('weak');
  show();
}
