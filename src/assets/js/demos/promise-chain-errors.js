const SCENARIOS = {
  bad: ['Server returns a 502 error page', () => new Response('<html><body>Bad Gateway</body></html>', { status: 502, headers: { 'Content-Type': 'text/html' } })],
  down: ['Network is down', () => { throw new TypeError('Failed to fetch'); }],
  ok: ['Server saves the draft', () => new Response('{"id":"d1","title":"Draft"}', { status: 200, headers: { 'Content-Type': 'application/json' } })],
};
const LATENCY = 250;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BTN = 'padding:6px 14px;border-radius:6px;font-size:13px;cursor:pointer;font-family:inherit;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const CELL = 'padding:6px 8px;border-top:1px solid var(--casebook-border);vertical-align:top;';

function brokenSave(env, draft) {
  env.setStatus('Saving…');
  env.fetch('/api/drafts', { method: 'POST', body: JSON.stringify(draft) })
    .then((res) => {
      res.json().then((data) => env.cache.set(data.id, data));
    })
    .catch(() => {})
    .then(() => env.setStatus('Saved'));
}

async function fixedSave(env, draft) {
  env.setStatus('Saving…');
  try {
    const res = await env.fetch('/api/drafts', { method: 'POST', body: JSON.stringify(draft) });
    if (!res.ok) throw new Error(`Save failed: HTTP ${res.status}`);
    const data = await res.json();
    env.cache.set(data.id, data);
    env.setStatus('Saved');
  } catch (err) {
    env.setStatus("Couldn't save. Your changes are still here.");
    env.reportError(err);
  }
}

async function run(save, make) {
  const result = { status: '', cache: new Map(), reported: [], escaped: [] };
  const onEscape = (e) => result.escaped.push(`${e.reason?.name}: ${e.reason?.message}`);
  window.addEventListener('unhandledrejection', onEscape);
  const env = {
    fetch: () => sleep(LATENCY).then(make),
    setStatus: (s) => { result.status = s; },
    cache: result.cache,
    reportError: (err) => result.reported.push(`${err.name}: ${err.message}`),
  };
  save(env, { title: 'Draft' });
  await sleep(LATENCY + 300);
  window.removeEventListener('unhandledrejection', onEscape);
  return result;
}

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  if (!host) return;
  host.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:14px;font-size:13px;color:var(--casebook-ink);">
      <label style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">Server response
        <select data-scenario style="font:inherit;padding:5px 6px;border-radius:6px;border:1px solid var(--casebook-border);background:var(--casebook-bg);color:var(--casebook-ink);">
          ${Object.entries(SCENARIOS).map(([k, [label]]) => `<option value="${k}">${label}</option>`).join('')}
        </select>
      </label>
      <button type="button" data-run style="${BTN}">Run both versions</button>
    </div>
    <div data-out aria-live="polite" style="margin-top:10px;font-size:13px;color:var(--casebook-ink);"></div>`;

  const out = host.querySelector('[data-out]');
  const btn = host.querySelector('[data-run]');
  const select = host.querySelector('[data-scenario]');

  btn.addEventListener('click', async () => {
    btn.disabled = true;
    const [label, make] = SCENARIOS[select.value];
    out.textContent = 'Running the broken version…';
    const broken = await run(brokenSave, make);
    out.textContent = 'Running the fixed version…';
    const fixed = await run(fixedSave, make);
    const list = (a) => (a.length ? a.join('; ') : 'none');
    const row = (name, b, f) => `<tr><th scope="row" style="${CELL}text-align:left;font-weight:500;color:var(--casebook-ink-muted);">${name}</th><td style="${CELL}">${b}</td><td style="${CELL}">${f}</td></tr>`;
    out.innerHTML = `
      <p style="margin:0 0 6px;">${label}:</p>
      <table style="width:100%;border-collapse:collapse;font-size:12.5px;">
        <thead><tr><td></td><th scope="col" style="text-align:left;padding:4px 8px;">Broken</th><th scope="col" style="text-align:left;padding:4px 8px;">Fixed</th></tr></thead>
        <tbody>
          ${row('Status shown', `<strong>${broken.status}</strong>`, `<strong>${fixed.status}</strong>`)}
          ${row('Drafts in cache', broken.cache.size, fixed.cache.size)}
          ${row('Reported to error tracking', list(broken.reported), list(fixed.reported))}
          ${row('Escaped the chain (unhandledrejection)', list(broken.escaped), list(fixed.escaped))}
        </tbody>
      </table>`;
    btn.disabled = false;
  });
}
