const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const DEFAULTS = { range: '30d', region: 'All' };

// React calls a state initializer during the first render, at that line.
const useState = (init) => [typeof init === 'function' ? init() : init, () => {}];

function BrokenDashboard(storage) {
  const [filters] = useState(() => {
    const saved = storage.getItem('filters');
    return saved ? normalize(JSON.parse(saved)) : DEFAULTS;
  });
  const normalize = (f) => ({ ...DEFAULTS, ...f });
  return filters;
}

const normalize = (f) => ({ ...DEFAULTS, ...f });

function FixedDashboard(storage) {
  const [filters] = useState(() => {
    const saved = storage.getItem('filters');
    return saved ? normalize(JSON.parse(saved)) : DEFAULTS;
  });
  return filters;
}

const storageWith = (value) => ({ getItem: () => value });

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  host.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Load as a new visitor, then a returning one</button>
    </div>
    <div data-out style="margin-top:10px;font-size:12.5px;color:var(--casebook-ink);"></div>`;
  const out = host.querySelector('[data-out]');

  host.querySelector('[data-run]').addEventListener('click', () => {
    const visitors = [['New visitor', storageWith(null)], ['Returning visitor', storageWith('{"region":"EMEA"}')]];
    const rows = [];
    for (const [who, storage] of visitors) {
      for (const [name, Component] of [['Broken', BrokenDashboard], ['Fixed', FixedDashboard]]) {
        let result;
        let good = true;
        try {
          result = `Rendered with region ${Component(storage).region}`;
        } catch (err) {
          good = false;
          result = `${err.name}: ${err.message}`;
        }
        rows.push(`<tr style="border-top:1px solid var(--casebook-border);"><td style="padding:4px 8px;">${who}</td><td style="padding:4px 8px;">${name}</td><td style="padding:4px 8px;font-weight:600;color:${good ? OK : BAD};overflow-wrap:anywhere;">${result}</td></tr>`);
      }
    }
    out.innerHTML = `<table style="border-collapse:collapse;width:100%;"><thead><tr><th scope="col" style="text-align:start;padding:4px 8px;">Visitor</th><th scope="col" style="text-align:start;padding:4px 8px;">Version</th><th scope="col" style="text-align:start;padding:4px 8px;">What happened</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
  });
}
