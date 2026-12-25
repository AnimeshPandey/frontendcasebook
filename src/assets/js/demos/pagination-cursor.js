import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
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
    <div class="dk-flex dk-wrap dk-gap-8">
      <button class="dk-btn" type="button" data-run>Read the feed while it changes</button>
      <button class="dk-btn" type="button" data-more>Load more</button>
      <button class="dk-btn" type="button" data-new>3 new events arrive</button>
      <button class="dk-btn" type="button" data-del>Delete an event you've seen</button>
    </div>
    <p class="dk-m-t8 dk-fs-12 dk-muted dk-break" data-req></p>
    <ol class="dk-relative dk-m-t8 dk-p-4-10-4-12 dk-list-none dk-max-h-270 dk-overflow-auto dk-overscroll-contain dk-border dk-r-10 dk-bg dk-fs-12-5 dk-ink" data-feed tabindex="0" aria-label="Activity feed"></ol>
    <div class="dk-grid dk-cols-120 dk-gap-6 dk-mt-8 dk-fs-12">
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Events shown twice</div><div class="dk-fs-18 dk-fw-700" data-dup>0</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Events never shown</div><div class="dk-fs-18 dk-fw-700" data-skip>0</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Requests</div><div class="dk-fs-18 dk-fw-700" data-n>0</div></div>
    </div>
    <p class="dk-m-t8 dk-fs-12-5 dk-muted" data-status role="status"></p>`;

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
      return `<li class="dk-flex dk-gap-8 dk-between dk-p-5-0 dk-border-b" data-i="${i}" style="${dup ? `background:rgba(204,75,60,.08);` : ''};">
        <span style="${gone ? 'text-decoration:line-through;color:var(--casebook-ink-muted);' : ''}">${text(id)}</span>
        <span class="dk-flex-none dk-fs-11-5 ${dup ? 'dk-bad' : 'dk-muted'}">${dup ? 'shown again ' : ''}evt_${id}</span></li>`;
    }).join('');
    const low = shown.length ? Math.min(...shown) : top;
    const missing = server.filter((e) => e.id <= top && e.id >= low && !seen.has(e.id)).map((e) => e.id);
    if (missing.length) feed.insertAdjacentHTML('beforeend', missing.map((id) => `<li class="dk-p-5-0 dk-bad dk-border-b">Never shown: ${text(id)} <span class="dk-fs-11-5">evt_${id}</span></li>`).join(''));
    $('[data-dup]').textContent = dups;
    $('[data-dup]').style.color = dups ? BAD : OK; $('[data-dup]').dataset.mark = dups ? 'bad' : 'ok';
    $('[data-skip]').textContent = missing.length;
    $('[data-skip]').style.color = missing.length ? BAD : OK; $('[data-skip]').dataset.mark = missing.length ? 'bad' : 'ok';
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
