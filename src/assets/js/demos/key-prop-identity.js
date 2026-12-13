import { wireToggleDemo } from './_demo-utils.js';

const TODOS = [
  { id: 'milk', label: 'Buy milk' },
  { id: 'dog',  label: 'Walk the dog' },
  { id: 'rent', label: 'Pay rent' },
];

let nodeCount = 0;

function makeRow() {
  const row = document.createElement('li');
  row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:6px;background:var(--casebook-surface-2);border:1px solid var(--casebook-border);margin-bottom:6px;';
  row.innerHTML = `<span style="font-size:13px;min-width:88px;"></span>
<input type="text" id="kp-node-${++nodeCount}" placeholder="Type here" autocomplete="off" style="flex:1;min-width:0;font-size:16px;padding:6px 8px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-surface);color:var(--casebook-ink);">`;
  return row;
}

export function initDemo(root) {
  function setup(vp, stableKey) {
    let items = [...TODOS];
    let added = 0;
    const rows = new Map();

    vp.innerHTML = `<div style="padding:14px 16px;">
<p style="font-size:11px;color:var(--casebook-ink-faint);margin:0 0 10px;">
  ${stableKey ? '✓ key={todo.id}: text moves with its item' : '✗ key={index}: text stays at position 0'}
</p>
<button type="button" id="cbk-prepend" style="padding:6px 16px;background:var(--casebook-surface-2);border:1px solid var(--casebook-border);border-radius:6px;font-size:12px;cursor:pointer;min-height:44px;color:var(--casebook-ink-muted);">Prepend item</button>
<ul id="cbk-list" style="list-style:none;margin:10px 0 0;padding:0;"></ul>
</div>`;
    const list = vp.querySelector('#cbk-list');

    // Same reuse rule as React: one DOM row per key, so a typed value stays with the key.
    function render(flash) {
      const keys = items.map((item, i) => (stableKey ? item.id : String(i)));
      for (const [k, row] of rows) if (!keys.includes(k)) { row.remove(); rows.delete(k); }
      items.forEach((item, i) => {
        let row = rows.get(keys[i]);
        if (!row) {
          row = makeRow();
          rows.set(keys[i], row);
          if (flash) {
            row.style.outline = '2px solid var(--casebook-accent)';
            setTimeout(() => { row.style.outline = ''; }, 900);
          }
        }
        row.querySelector('span').textContent = item.label;
        row.querySelector('input').setAttribute('aria-label', `Note for ${item.label}`);
        list.appendChild(row);
      });
    }

    render(false);
    rows.get(stableKey ? TODOS[0].id : '0').querySelector('input').value = 'Casey';

    vp.querySelector('#cbk-prepend').addEventListener('click', () => {
      added += 1;
      items = [{ id: `new-${added}`, label: `New item ${added}` }, ...items];
      render(true);
    });
  }

  wireToggleDemo(root, {
    renderBroken: vp => setup(vp, false),
    renderFixed:  vp => setup(vp, true),
  });
}
