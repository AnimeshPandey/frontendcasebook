import { wireToggleDemo } from './_demo-utils.js';

const NET = { fast: 250, slow: 2000, offline: 700 };
const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const EXTRA = ['Pricing page test', 'Support macros', 'Android widget'];

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); };
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
  const fixed = mode === 'fixed';
  const server = { projects: ['Q4 launch', 'Onboarding revamp', 'Billing v2', 'Mobile nav'], unread: 3 };
  let cache = null;
  let net = 'slow';
  let loadId = 0;
  const stats = { req: 0, waited: 0 };

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
      <button type="button" data-reload style="${BTN}font-weight:600;">↻ Reload the app</button>
      <button type="button" data-add style="${BTN}">A teammate adds a project</button>
    </div>
    <div role="group" aria-label="Network" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px;font-size:12.5px;color:var(--casebook-ink-muted);">
      Network:
      ${Object.keys(NET).map((k) => `<button type="button" data-net="${k}" aria-pressed="${k === net}" style="${BTN}padding:4px 10px;font-size:12.5px;">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}
    </div>
    <p style="margin:8px 0 0;font-size:12px;color:var(--casebook-ink-muted);">${fixed ? 'Render the saved copy of <code>/api/shell</code>, fetch in the background, then update the page.' : 'Wait for <code>/api/shell</code> on every load before showing anything.'}</p>
    <div style="margin-top:10px;border:1px solid var(--casebook-border);border-radius:10px;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid var(--casebook-border);background:var(--casebook-bg);">
        <strong style="font-size:13px;color:var(--casebook-ink);">Acme workspace</strong>
        <span data-pill role="status" style="font-size:12px;color:var(--casebook-ink-muted);"></span>
      </div>
      <div style="display:grid;grid-template-columns:minmax(0,170px) minmax(0,1fr);min-height:170px;">
        <nav aria-label="Projects" style="padding:8px 10px;border-right:1px solid var(--casebook-border);"><ul data-list style="list-style:none;margin:0;padding:0;font-size:13px;color:var(--casebook-ink);"></ul></nav>
        <div data-main style="padding:10px;font-size:13px;color:var(--casebook-ink-muted);"></div>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Last reload: projects visible after</div><div data-ttc style="font-size:18px;font-weight:700;">-</div></div>
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Time spent looking at a skeleton</div><div data-waited style="font-size:18px;font-weight:700;">0 ms</div></div>
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Requests sent</div><div data-req style="font-size:18px;font-weight:700;">0</div></div>
    </div>`;

  const $ = (s) => vp.querySelector(s);
  const list = $('[data-list]');
  const main = $('[data-main]');
  const pill = $('[data-pill]');

  const fetchShell = () => new Promise((resolve, reject) => {
    stats.req++;
    $('[data-req]').textContent = stats.req;
    const n = net;
    later(() => (n === 'offline' ? reject(new Error('offline')) : resolve(structuredClone(server))), NET[n]);
  });

  const skeleton = () => {
    list.innerHTML = Array.from({ length: 4 }, () => '<li aria-hidden="true" style="height:12px;margin:9px 0;border-radius:4px;background:var(--casebook-border);"></li>').join('');
    main.innerHTML = '<div aria-hidden="true" style="height:12px;width:60%;border-radius:4px;background:var(--casebook-border);"></div>';
    main.setAttribute('aria-busy', 'true');
  };
  const render = (data, fresh = []) => {
    list.innerHTML = data.projects.map((p) => `<li style="padding:5px 0;">${p}${fresh.includes(p) ? ' <span style="font-size:11px;font-weight:700;color:#fff;background:' + OK + ';border-radius:4px;padding:1px 5px;">New</span>' : ''}</li>`).join('');
    main.removeAttribute('aria-busy');
    main.innerHTML = `<span style="color:var(--casebook-ink);">${data.projects.length} projects, ${data.unread} unread updates.</span>`;
  };
  const visible = (start) => {
    const ms = Math.round(performance.now() - start);
    $('[data-ttc]').textContent = `${ms.toLocaleString()} ms`;
    $('[data-ttc]').style.color = ms > 1000 ? BAD : OK;
  };

  const load = async () => {
    const id = ++loadId;
    const start = performance.now();
    let shown = false;
    if (fixed && cache) {
      render(cache.data);
      visible(start);
      shown = true;
      pill.textContent = 'Checking for updates…';
      pill.style.color = 'var(--casebook-ink-muted)';
    } else {
      skeleton();
      pill.textContent = '';
    }
    try {
      const data = await fetchShell();
      if (id !== loadId || ac.signal.aborted) return;
      const fresh = cache ? data.projects.filter((p) => !cache.data.projects.includes(p)) : [];
      if (!shown) { stats.waited += performance.now() - start; visible(start); }
      if (fixed) cache = { data, at: Date.now() };
      render(data, fixed ? fresh : []);
      if (fixed) {
        pill.textContent = fresh.length ? `Updated: ${fresh.length} new project${fresh.length > 1 ? 's' : ''}` : 'Up to date';
        pill.style.color = OK;
      }
    } catch {
      if (id !== loadId || ac.signal.aborted) return;
      if (!shown) stats.waited += performance.now() - start;
      if (shown) {
        pill.textContent = `Offline. Showing the copy saved ${Math.round((Date.now() - cache.at) / 1000)} s ago.`;
        pill.style.color = BAD;
      } else {
        list.innerHTML = '';
        main.removeAttribute('aria-busy');
        main.innerHTML = `<span style="color:${BAD};">Couldn't load your workspace. Check your connection and reload.</span>`;
        $('[data-ttc]').textContent = 'never';
        $('[data-ttc]').style.color = BAD;
      }
    }
    $('[data-waited]').textContent = `${Math.round(stats.waited).toLocaleString()} ms`;
    $('[data-waited]').style.color = stats.waited > 1000 ? BAD : 'var(--casebook-ink)';
  };

  $('[data-reload]').addEventListener('click', load, { signal: ac.signal });
  $('[data-add]').addEventListener('click', () => {
    const next = EXTRA.find((p) => !server.projects.includes(p));
    if (next) server.projects.push(next);
    server.unread++;
    $('[data-add]').textContent = next ? `Added "${next}" on the server` : 'No more to add';
  }, { signal: ac.signal });
  vp.querySelectorAll('[data-net]').forEach((b) => b.addEventListener('click', () => {
    net = b.dataset.net;
    vp.querySelectorAll('[data-net]').forEach((x) => {
      x.setAttribute('aria-pressed', String(x === b));
      x.style.fontWeight = x === b ? '700' : '400';
    });
  }, { signal: ac.signal }));
  vp.querySelector(`[data-net="${net}"]`).style.fontWeight = '700';
  load();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
