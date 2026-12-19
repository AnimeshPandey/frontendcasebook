/**
 * demos/derived-state-anti-pattern.js
 * Export: initDemo(root)
 * demoType "toggle": a transactions list with a search box, a delete button per
 * row and a total. Broken mode stores the filtered rows and total as state,
 * synced by an effect whose dependency list has only the search text, as
 * React would run it. Fixed mode computes both on every render.
 */
import { wireToggleDemo } from './_demo-utils.js';

const START = [
  { id: 1, name: 'Rent', amount: 1200 },
  { id: 2, name: 'Groceries', amount: 86 },
  { id: 3, name: 'Gym', amount: 40 },
  { id: 4, name: 'Groceries refund', amount: -12 },
  { id: 5, name: 'Internet', amount: 55 },
];

const money = (n) => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function mount(vp, broken) {
  const state = { items: START.slice(), query: '', shown: START.slice(), syncedQuery: '' };
  const visible = () => state.items.filter((i) => i.name.toLowerCase().includes(state.query.toLowerCase()));

  vp.innerHTML = `
    <pre style="font-size:11px;font-family:var(--casebook-mono, monospace);background:var(--casebook-surface-2);border:1px solid var(--casebook-border);border-radius:6px;padding:8px 10px;margin:0 0 10px;overflow-x:auto;">${broken
      ? 'useEffect(() =&gt; setShown(items.filter(match)), [query]); // items missing'
      : 'const shown = items.filter(match); // computed every render'}</pre>
    <label style="display:block;font-size:12px;margin-bottom:8px;">Search
      <input type="search" data-q style="display:block;width:100%;max-width:280px;margin-top:4px;padding:6px 8px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-surface);color:inherit;font:inherit;min-height:36px;">
    </label>
    <ul data-rows style="list-style:none;margin:0 0 8px;padding:0;display:grid;gap:4px;"></ul>
    <p data-total style="font-size:13px;font-weight:600;margin:0 0 4px;"></p>
    <p data-status role="status" style="font-size:12px;color:var(--casebook-ink-faint);margin:0;"></p>`;

  const rowsEl = vp.querySelector('[data-rows]');
  const totalEl = vp.querySelector('[data-total]');
  const statusEl = vp.querySelector('[data-status]');

  function render() {
    if (broken && state.syncedQuery !== state.query) {
      state.syncedQuery = state.query;
      state.shown = visible();
    }
    const rows = broken ? state.shown : visible();
    const stale = rows.filter((r) => !state.items.some((i) => i.id === r.id));
    rowsEl.innerHTML = rows.map((r) => `
      <li style="display:flex;align-items:center;gap:8px;padding:4px 8px;border:1px solid var(--casebook-border);border-radius:6px;">
        <span style="flex:1;min-width:0;overflow-wrap:anywhere;">${esc(r.name)}</span>
        <span style="font-family:var(--casebook-mono, monospace);">${money(r.amount)}</span>
        <button type="button" data-del="${r.id}" aria-label="Delete ${esc(r.name)}" style="min-height:32px;min-width:32px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-surface-2);color:inherit;cursor:pointer;">✕</button>
      </li>`).join('') || '<li style="font-size:12px;color:var(--casebook-ink-faint);">No rows</li>';
    totalEl.textContent = 'Total: ' + money(rows.reduce((s, r) => s + r.amount, 0));
    statusEl.textContent = stale.length
      ? `Deleted but still shown: ${stale.map((r) => r.name).join(', ')}. The effect only reruns when the search changes.`
      : `${state.items.length} rows in state, ${rows.length} shown.`;
  }

  vp.querySelector('[data-q]').addEventListener('input', (e) => { state.query = e.target.value; render(); });
  rowsEl.addEventListener('click', (e) => {
    const id = Number(e.target.closest('[data-del]')?.dataset.del);
    if (!id) return;
    state.items = state.items.filter((i) => i.id !== id);
    render();
  });
  render();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => mount(vp, true),
    renderFixed: (vp) => mount(vp, false),
  });
}
