const SCENARIOS = {
  bad: ['Server returns a 502 error page', () => new Response('<html><body>Bad Gateway</body></html>', { status: 502, headers: { 'Content-Type': 'text/html' } })],
  down: ['Network is down', () => { throw new TypeError('Failed to fetch'); }],
  ok: ['Server saves the draft', () => new Response('{"id":"d1","title":"Draft"}', { status: 200, headers: { 'Content-Type': 'application/json' } })],
};
const LATENCY = 250;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
    <div class="dk-flex dk-wrap dk-gap-8 dk-items-center dk-mt-14 dk-fs-13 dk-ink">
      <label class="dk-flex dk-wrap dk-gap-6 dk-items-center">Server response
        <select class="dk-font-inherit dk-p-5-6 dk-r-6 dk-border dk-bg dk-ink" data-scenario>
          ${Object.entries(SCENARIOS).map(([k, [label]]) => `<option value="${k}">${label}</option>`).join('')}
        </select>
      </label>
      <button class="dk-btn" type="button" data-run>Run both versions</button>
    </div>
    <div class="dk-mt-10 dk-fs-13 dk-ink" data-out aria-live="polite"></div>`;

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
    const row = (name, b, f) => `<tr><th class="dk-p-6-8 dk-border-t dk-va-top dk-text-left dk-fw-500 dk-muted" scope="row">${name}</th><td class="dk-p-6-8 dk-border-t dk-va-top">${b}</td><td class="dk-p-6-8 dk-border-t dk-va-top">${f}</td></tr>`;
    out.innerHTML = `
      <p class="dk-m-b6">${label}:</p>
      <table class="dk-w-full dk-collapse dk-fs-12-5">
        <thead><tr><td></td><th class="dk-text-left dk-p-4-8" scope="col">Broken</th><th class="dk-text-left dk-p-4-8" scope="col">Fixed</th></tr></thead>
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
