import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TILE = 'padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;';
const PAGE = 8;
const WHO = ['Priya', 'Kai', 'Ana', 'Sam', 'Lee', 'Noor'];
const DID = ['edited', 'commented on', 'shared', 'renamed a task in', 'added a file to'];
const WHAT = ['Q4 launch', 'Brand refresh', 'Hiring plan'];
const text = (id) => `${WHO[id % 6]} ${DID[id % 5]} ${WHAT[id % 3]}`;

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); };
  const later = (fn, ms) => new Promise((r) => { const id = setTimeout(() => { timers.delete(id); r(fn()); }, ms); timers.add(id); });
  const cursor = mode === 'fixed';
  let server;
  let shown;
  let top;
  let requests;
  let newest;

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Read the feed while it changes</button>
      <button type="button" data-more style="${BTN}">Load more</button>
      <button type="button" data-new style="${BTN}">3 new events arrive</button>
      <button type="button" data-del style="${BTN}">Delete an event you've seen</button>
    </div>
    <p data-req style="margin:8px 0 0;font-size:12px;color:var(--casebook-ink-muted);overflow-wrap:anywhere;"></p>
    <ol data-feed tabindex="0" aria-label="Activity feed" style="position:relative;margin:8px 0 0;padding:4px 10px 4px 12px;list-style:none;max-height:270px;overflow:auto;overscroll-behavior:contain;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-bg);font-size:12.5px;color:var(--casebook-ink);"></ol>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Events shown twice</div><div data-dup style="font-size:18px;font-weight:700;">0</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Events never shown</div><div data-skip style="font-size:18px;font-weight:700;">0</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Requests</div><div data-n style="font-size:18px;font-weight:700;">0</div></div>
    </div>
    <p data-status role="status" style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);"></p>`;

  const $ = (s) => vp.querySelector(s);
  const feed = $('[data-feed]');

  const paint = (firstNew = -1) => {
    const seen = new Set();
    const exists = new Set(server.map((e) => e.id));
    let dups = 0;
    feed.innerHTML = shown.map((id, i) => {
      const dup = seen.has(id);
      if (dup) dups++;
      seen.add(id);
      const gone = !exists.has(id);
      return `<li data-i="${i}" style="display:flex;gap:8px;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--casebook-border);${dup ? `background:rgba(204,75,60,.08);` : ''}">
        <span style="${gone ? 'text-decoration:line-through;color:var(--casebook-ink-muted);' : ''}">${text(id)}</span>
        <span style="flex:none;font-size:11.5px;color:${dup ? BAD : 'var(--casebook-ink-muted)'};">${dup ? 'shown again ' : ''}evt_${id}</span></li>`;
    }).join('');
    const low = shown.length ? Math.min(...shown) : top;
    const missing = server.filter((e) => e.id <= top && e.id >= low && !seen.has(e.id)).map((e) => e.id);
    if (missing.length) feed.insertAdjacentHTML('beforeend', missing.map((id) => `<li style="padding:5px 0;color:${BAD};border-bottom:1px solid var(--casebook-border);">Never shown: ${text(id)} <span style="font-size:11.5px;">evt_${id}</span></li>`).join(''));
    $('[data-dup]').textContent = dups;
    $('[data-dup]').style.color = dups ? BAD : OK;
    $('[data-skip]').textContent = missing.length;
    $('[data-skip]').style.color = missing.length ? BAD : OK;
    $('[data-n]').textContent = requests;
    const li = firstNew >= 0 && feed.querySelector(`[data-i="${firstNew}"]`);
    if (li) feed.scrollTop = li.offsetTop - 4;
  };

  const fetchPage = () => {
    requests++;
    let page;
    if (cursor) {
      const after = shown.length ? shown[shown.length - 1] : null;
      $('[data-req]').innerHTML = `<code>GET /events?${after ? `after=evt_${after}&amp;` : ''}limit=${PAGE}</code>`;
      page = server.filter((e) => after === null || e.id < after).slice(0, PAGE);
    } else {
      $('[data-req]').innerHTML = `<code>GET /events?offset=${shown.length}&amp;limit=${PAGE}</code>`;
      page = server.slice(shown.length, shown.length + PAGE);
    }
    const first = shown.length;
    shown.push(...page.map((e) => e.id));
    paint(first);
  };

  const arrive = () => {
    for (let i = 0; i < 3; i++) server.unshift({ id: ++newest });
    $('[data-status]').textContent = '3 new events were added at the top of the server\'s list.';
    paint();
  };

  const remove = () => {
    const unique = [...new Set(shown)].filter((id) => server.some((e) => e.id === id));
    const id = unique[unique.length - 3];
    if (id === undefined) return;
    server = server.filter((e) => e.id !== id);
    $('[data-status]').textContent = `Someone deleted evt_${id}, an event you've already seen.`;
    paint();
  };

  const reset = () => {
    newest = 60;
    server = Array.from({ length: 60 }, (_, i) => ({ id: 60 - i }));
    shown = [];
    requests = 0;
    top = 60;
    $('[data-status]').textContent = '';
    fetchPage();
  };

  $('[data-more]').addEventListener('click', fetchPage, { signal: ac.signal });
  $('[data-new]').addEventListener('click', arrive, { signal: ac.signal });
  $('[data-del]').addEventListener('click', remove, { signal: ac.signal });
  $('[data-run]').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const all = [...vp.querySelectorAll('button')];
    all.forEach((b) => { b.disabled = true; });
    reset();
    await later(arrive, 700);
    await later(fetchPage, 900);
    await later(remove, 900);
    await later(fetchPage, 900);
    if (ac.signal.aborted) return;
    all.forEach((b) => { b.disabled = false; });
    btn.focus();
  }, { signal: ac.signal });
  reset();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
