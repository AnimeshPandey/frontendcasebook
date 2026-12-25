import { wireToggleDemo } from './_demo-utils.js';

const NET = { fast: 250, slow: 2000, offline: 700 };
const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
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
    <div class="dk-flex dk-wrap dk-gap-8 dk-items-center">
      <button class="dk-btn" type="button" data-reload>↻ Reload the app</button>
      <button class="dk-btn" type="button" data-add>A teammate adds a project</button>
    </div>
    <div class="dk-flex dk-wrap dk-gap-6 dk-items-center dk-mt-8 dk-fs-12-5 dk-muted" role="group" aria-label="Network">
      Network:
      ${Object.keys(NET).map((k) => `<button type="button" data-net="${k}" aria-pressed="${k === net}" style="${BTN}padding:4px 10px;font-size:12.5px;">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}
    </div>
    <p class="dk-m-t8 dk-fs-12 dk-muted">${fixed ? 'Render the saved copy of <code>/api/shell</code>, fetch in the background, then update the page.' : 'Wait for <code>/api/shell</code> on every load before showing anything.'}</p>
    <div class="dk-mt-10 dk-border dk-r-10 dk-overflow-hidden">
      <div class="dk-flex dk-between dk-items-center dk-gap-8 dk-p-8-10 dk-border-b dk-bg">
        <strong class="dk-fs-13 dk-ink">Acme workspace</strong>
        <span class="dk-fs-12 dk-muted" data-pill role="status"></span>
      </div>
      <div class="dk-grid dk-cols-minmax-0-170-minmax-0-1fr dk-min-h-170">
        <nav class="dk-p-8-10 dk-border-r" aria-label="Projects"><ul class="dk-list-none dk-m-0 dk-p-0 dk-fs-13 dk-ink" data-list></ul></nav>
        <div class="dk-p-10 dk-fs-13 dk-muted" data-main></div>
      </div>
    </div>
    <div class="dk-grid dk-cols-140 dk-gap-6 dk-mt-8 dk-fs-12">
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Last reload: projects visible after</div><div class="dk-fs-18 dk-fw-700" data-ttc>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Time spent looking at a skeleton</div><div class="dk-fs-18 dk-fw-700" data-waited>0 ms</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Requests sent</div><div class="dk-fs-18 dk-fw-700" data-req>0</div></div>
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
    list.innerHTML = Array.from({ length: 4 }, () => '<li class="dk-h-12 dk-m-9-0 dk-r-4 dk-bg-border" aria-hidden="true"></li>').join('');
    main.innerHTML = '<div class="dk-h-12 dk-w-60pct dk-r-4 dk-bg-border" aria-hidden="true"></div>';
    main.setAttribute('aria-busy', 'true');
  };
  const render = (data, fresh = []) => {
    list.innerHTML = data.projects.map((p) => `<li class="dk-p-5-0">${p}${fresh.includes(p) ? ' <span class="dk-fs-11 dk-fw-700 dk-c-bg dk-bg-ok-v2 dk-r-4 dk-p-1-5">New</span>' : ''}</li>`).join('');
    main.removeAttribute('aria-busy');
    main.innerHTML = `<span class="dk-ink">${data.projects.length} projects, ${data.unread} unread updates.</span>`;
  };
  const visible = (start) => {
    const ms = Math.round(performance.now() - start);
    $('[data-ttc]').textContent = `${ms.toLocaleString()} ms`;
    $('[data-ttc]').style.color = ms > 1000 ? BAD : OK; $('[data-ttc]').dataset.mark = ms > 1000 ? 'bad' : 'ok';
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
      pill.style.color = 'var(--casebook-ink-muted)'; delete pill.dataset.mark;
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
        pill.style.color = OK; pill.dataset.mark = 'ok';
      }
    } catch {
      if (id !== loadId || ac.signal.aborted) return;
      if (!shown) stats.waited += performance.now() - start;
      if (shown) {
        pill.textContent = `Offline. Showing the copy saved ${Math.round((Date.now() - cache.at) / 1000)} s ago.`;
        pill.style.color = BAD; pill.dataset.mark = 'bad';
      } else {
        list.innerHTML = '';
        main.removeAttribute('aria-busy');
        main.innerHTML = `<span class="dk-bad">Couldn't load your workspace. Check your connection and reload.</span>`;
        $('[data-ttc]').textContent = 'never';
        $('[data-ttc]').style.color = BAD; $('[data-ttc]').dataset.mark = 'bad';
      }
    }
    $('[data-waited]').textContent = `${Math.round(stats.waited).toLocaleString()} ms`;
    $('[data-waited]').style.color = stats.waited > 1000 ? BAD : 'var(--casebook-ink)'; if (stats.waited > 1000) $('[data-waited]').dataset.mark = 'bad'; else delete $('[data-waited]').dataset.mark;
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
