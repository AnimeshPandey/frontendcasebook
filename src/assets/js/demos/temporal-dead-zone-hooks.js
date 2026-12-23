const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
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
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-12">
      <button class="dk-btn" type="button" data-run>Load as a new visitor, then a returning one</button>
    </div>
    <div class="dk-mt-10 dk-fs-12-5 dk-ink" data-out></div>`;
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
        rows.push(`<tr class="dk-border-t"><td class="dk-p-4-8">${who}</td><td class="dk-p-4-8">${name}</td><td style="padding:4px 8px;font-weight:600;color:${good ? OK : BAD};overflow-wrap:anywhere;">${result}</td></tr>`);
      }
    }
    out.innerHTML = `<table class="dk-collapse dk-w-full"><thead><tr><th class="dk-text-start dk-p-4-8" scope="col">Visitor</th><th class="dk-text-start dk-p-4-8" scope="col">Version</th><th class="dk-text-start dk-p-4-8" scope="col">What happened</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
  });
}
