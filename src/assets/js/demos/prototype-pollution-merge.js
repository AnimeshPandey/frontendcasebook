const PRESETS = [
  { label: 'Normal settings', json: '{"theme": "dark", "table": {"density": "compact"}}' },
  { label: '__proto__ payload', json: '{"__proto__": {"isAdmin": true}}' },
  { label: 'constructor.prototype payload', json: '{"constructor": {"prototype": {"isAdmin": true}}}' },
];
const IMPLS = [
  { id: 'naive', label: 'Naive merge' },
  { id: 'protoOnly', label: 'Blocks __proto__ only' },
  { id: 'safe', label: 'safeMerge' },
];
const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';

const FRAME = `<!doctype html><script>
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function naive(target, source) {
  for (const key in source) {
    const value = source[key];
    if (value && typeof value === 'object') { if (!(key in target)) target[key] = {}; naive(target[key], value); }
    else target[key] = value;
  }
  return target;
}
function protoOnly(target, source) {
  for (const key in source) {
    if (key === '__proto__') continue;
    const value = source[key];
    if (value && typeof value === 'object') { if (!(key in target)) target[key] = {}; protoOnly(target[key], value); }
    else target[key] = value;
  }
  return target;
}
const BLOCKED = new Set(['__proto__', 'constructor', 'prototype']);
function safe(target, source) {
  for (const key of Object.keys(source)) {
    if (BLOCKED.has(key)) continue;
    const value = source[key];
    if (isObj(value)) { if (!Object.hasOwn(target, key) || !isObj(target[key])) target[key] = {}; safe(target[key], value); }
    else target[key] = value;
  }
  return target;
}
const IMPLS = { naive, protoOnly, safe };
onmessage = (e) => {
  let out;
  try {
    const settings = { theme: 'light' };
    IMPLS[e.data.impl](settings, JSON.parse(e.data.json));
    const user = { name: 'guest' };
    out = { added: Object.keys(Object.prototype), isAdmin: user.isAdmin, settings: JSON.stringify(settings) };
  } catch (err) { out = { error: err.message }; }
  parent.postMessage({ tag: 'cbk-pp', impl: e.data.impl, ...out }, '*');
};
<\/script>`;

const runIn = (impl, json) => new Promise((resolve) => {
  const f = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-scripts');
  f.setAttribute('aria-hidden', 'true');
  f.tabIndex = -1;
  f.style.cssText = 'position:absolute;width:0;height:0;border:0;';
  const done = (r) => { window.removeEventListener('message', onMsg); clearTimeout(timer); f.remove(); resolve(r); };
  const onMsg = (e) => { if (e.source === f.contentWindow && e.data?.tag === 'cbk-pp') done(e.data); };
  const timer = setTimeout(() => done({ error: 'No answer from the frame' }), 3000);
  window.addEventListener('message', onMsg);
  f.addEventListener('load', () => f.contentWindow.postMessage({ impl, json }, '*'), { once: true });
  f.srcdoc = FRAME;
  document.body.append(f);
});

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  if (!host) return;
  host.innerHTML = `
    <div style="margin-top:14px;">
      <div style="display:flex;flex-wrap:wrap;gap:6px;" role="group" aria-label="Payload presets">
        ${PRESETS.map((p, i) => `<button type="button" data-preset="${i}" aria-pressed="${i === 1}" style="${BTN}">${p.label}</button>`).join('')}
      </div>
      <label style="display:block;margin-top:10px;font-size:12.5px;color:var(--casebook-ink-muted);" for="cbk-pp-json">JSON from the shared link</label>
      <textarea id="cbk-pp-json" data-json rows="2" spellcheck="false" style="box-sizing:border-box;width:100%;margin-top:4px;padding:8px;border-radius:6px;border:1px solid var(--casebook-border);background:var(--casebook-bg);color:var(--casebook-ink);${MONO}">${esc(PRESETS[1].json)}</textarea>
      <button type="button" data-run style="${BTN}margin-top:8px;">Merge</button>
      <div role="region" tabindex="0" aria-label="Merge results" style="overflow-x:auto;margin-top:10px;">
        <table style="width:100%;min-width:480px;border-collapse:collapse;font-size:12.5px;color:var(--casebook-ink);">
          <thead><tr style="text-align:left;border-bottom:1px solid var(--casebook-border);">
            <th scope="col" style="padding:6px 8px 6px 0;">Merge</th>
            <th scope="col" style="padding:6px 8px;">New object has isAdmin?</th>
            <th scope="col" style="padding:6px 8px;">Added to Object.prototype</th>
            <th scope="col" style="padding:6px 0 6px 8px;">settings after merge</th>
          </tr></thead>
          <tbody data-rows></tbody>
        </table>
      </div>
      <p data-summary role="status" style="margin:8px 0 0;font-size:13px;color:var(--casebook-ink);"></p>
    </div>`;

  const json = host.querySelector('[data-json]');
  const runBtn = host.querySelector('[data-run]');
  host.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
    host.querySelectorAll('[data-preset]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    json.value = PRESETS[b.dataset.preset].json;
  }));

  runBtn.addEventListener('click', async () => {
    runBtn.disabled = true;
    const results = [];
    for (const impl of IMPLS) results.push({ impl, r: await runIn(impl.id, json.value) });
    host.querySelector('[data-rows]').innerHTML = results.map(({ impl, r }) => {
      if (r.error) return `<tr style="border-bottom:1px solid var(--casebook-border);"><td style="padding:8px 8px 8px 0;">${impl.label}</td><td colspan="3" style="padding:8px;color:${BAD};">${esc(r.error)}</td></tr>`;
      const bad = r.added.length > 0;
      return `<tr style="border-bottom:1px solid var(--casebook-border);">
        <td style="padding:8px 8px 8px 0;">${impl.label}</td>
        <td style="padding:8px;font-weight:600;color:${r.isAdmin === undefined ? OK : BAD};">${r.isAdmin === undefined ? 'No' : `Yes: ${esc(JSON.stringify(r.isAdmin))}`}</td>
        <td style="padding:8px;${MONO}color:${bad ? BAD : OK};">${bad ? esc(r.added.join(', ')) : 'nothing'}</td>
        <td style="padding:8px 0 8px 8px;${MONO}">${esc(r.settings)}</td>
      </tr>`;
    }).join('');
    const hit = results.filter(({ r }) => r.added?.length).map(({ impl }) => impl.label);
    host.querySelector('[data-summary]').textContent = hit.length
      ? `Polluted: ${hit.join(' and ')}. Every plain object in that frame now inherits the payload.`
      : 'No merge touched Object.prototype.';
    runBtn.disabled = false;
  });
}
