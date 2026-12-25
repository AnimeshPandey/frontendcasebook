import { wireToggleDemo } from './_demo-utils.js';

const BAD = 'var(--casebook-critical)';

function seedDb() {
  const rows = [
    ['A', 'Draft launch email', false], ['A', 'Book venue', true], ['A', 'Write report', false],
    ['B', 'Fix login bug', false], ['B', 'Review report', false], ['B', 'Update docs', true],
    ['C', 'Plan sprint', false], ['C', 'Report numbers', false], ['C', 'Hire designer', false],
  ];
  return { todos: rows.map(([p, t, done], i) => ({ id: i + 1, p, t, done })), next: 10 };
}

export const SCRIPT = [
  ['rename', 3, 'Write Q3 report'], ['toggle', 1], ['move', 5, 'C'], ['add', 'A', 'Send invoices'],
  ['rename', 4, 'Fix sign-in bug'], ['toggle', 7], ['remove', 2], ['move', 8, 'A'],
  ['rename', 8, 'Report KPIs'], ['toggle', 3], ['add', 'B', 'Report outage'], ['remove', 9],
  ['rename', 1, 'Send launch email'], ['move', 1, 'B'], ['toggle', 4], ['add', 'C', 'Book flights'],
  ['rename', 5, 'Review Q3 report'], ['remove', 6], ['toggle', 8], ['move', 3, 'C'],
];

function apply(db, [op, a, b]) {
  const todo = db.todos.find((x) => x.id === a);
  if (op === 'rename') todo.t = b;
  if (op === 'toggle') todo.done = !todo.done;
  if (op === 'move') todo.p = b;
  if (op === 'add') db.todos.push({ id: db.next++, p: a, t: b, done: false });
  if (op === 'remove') db.todos = db.todos.filter((x) => x.id !== a);
}

export function invalidates([op, a, b]) {
  if (op === 'rename') return [`todo:${a}`, 'titles'];
  if (op === 'toggle') return [`todo:${a}`, 'stats'];
  if (op === 'move') return [`todo:${a}`, `list:${b}`, 'stats'];
  if (op === 'add') return [`list:${a}`, 'stats', 'titles', 'count'];
  return [`todo:${a}`, 'stats', 'titles', 'count'];
}

const list = (p) => ({
  name: `Project ${p} list`,
  run: (db) => db.todos.filter((x) => x.p === p).map((x) => ({ id: x.id, t: x.t, done: x.done })),
  tags: (data) => [`list:${p}`, ...data.map((x) => `todo:${x.id}`)],
});
const detail = (id) => ({
  name: `Task ${id} detail`,
  run: (db) => { const x = db.todos.find((y) => y.id === id); return x ? { ...x } : 'deleted'; },
  tags: () => [`todo:${id}`],
});

export const SCREENS = [
  list('A'), list('B'), list('C'),
  ...[1, 3, 4, 5, 7, 8].map(detail),
  { name: 'Open counts', run: (db) => ['A', 'B', 'C'].map((p) => db.todos.filter((x) => x.p === p && !x.done).length), tags: () => ['stats'] },
  { name: 'Search "report"', run: (db) => db.todos.filter((x) => /report/i.test(x.t)).map((x) => x.t), tags: () => ['titles'] },
  { name: 'Total count', run: (db) => db.todos.length, tags: () => ['count'] },
];

export function runCache(strategy) {
  const db = seedDb();
  const cache = SCREENS.map((q) => ({ data: q.run(db), refetches: 0 }));
  let refetches = 0;
  let staleReads = 0;
  for (const m of SCRIPT) {
    apply(db, m);
    const touched = invalidates(m);
    SCREENS.forEach((q, i) => {
      const hit = strategy === 'everything' || (strategy === 'tags' && q.tags(cache[i].data).some((t) => touched.includes(t)));
      if (hit) { cache[i].data = q.run(db); cache[i].refetches++; refetches++; }
    });
    staleReads += SCREENS.filter((q, i) => JSON.stringify(q.run(db)) !== JSON.stringify(cache[i].data)).length;
  }
  const stale = SCREENS.map((q, i) => JSON.stringify(q.run(db)) !== JSON.stringify(cache[i].data));
  return { refetches, staleReads, stale, perScreen: cache.map((c) => c.refetches) };
}

function setup(vp, mode) {
  const strategy = mode === 'fixed' ? 'tags' : 'none';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">A task tracker with 12 screens mounted, each reading from one shared query cache. The script makes 20 edits on the server: renames, ticks, moves, adds and deletes. ${strategy === 'tags' ? 'Each query lists the tags its data contains; each edit names the tags it changes; the cache refetches only queries whose tags overlap.' : 'Edits succeed on the server, and nothing tells the cache.'}</p>
    <button class="dk-btn dk-mt-8" type="button" data-run>Run 20 edits</button>
    <div class="dk-mt-8 dk-fs-13 dk-lh-16" data-out role="status"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = runCache(strategy);
    const all = { none: runCache('none'), everything: runCache('everything'), tags: runCache('tags') };
    const cards = SCREENS.map((q, i) => `<li class="dk-p-6-8 dk-r-6 dk-fs-12" style="border:1px solid ${r.stale[i] ? BAD : 'var(--casebook-border)'};"><strong>${q.name}</strong><br>${r.stale[i] ? `<span class="dk-bad" data-no-mark>✗ stale</span>` : `<span class="dk-ok" data-no-mark>✓ current</span>`}, ${r.perScreen[i]} refetch${r.perScreen[i] === 1 ? '' : 'es'}</li>`).join('');
    const rows = [['Refetch nothing', all.none], ['Refetch everything', all.everything], ['Refetch by tag', all.tags]]
      .map(([k, v]) => `<tr><th class="dk-text-left dk-fw-400 dk-p-2-12-2-0" scope="row">${k}</th><td class="dk-text-right dk-p-r-12 dk-tabular">${v.refetches}</td><td class="dk-text-right dk-tabular">${v.staleReads}</td></tr>`).join('');
    const staleNow = r.stale.filter(Boolean).length;
    vp.querySelector('[data-out]').innerHTML = `${strategy === 'tags'
      ? `<strong class="dk-ok">0 of 12 screens stale after ${r.refetches} refetches.</strong> Refetching every screen after every edit would also leave none stale, at ${all.everything.refetches} refetches.`
      : `<strong class="dk-bad">${staleNow} of 12 screens show old data.</strong> Over the run, screens showed data the server had already changed ${r.staleReads} times.`}
      <ul class="dk-list-none dk-p-0 dk-m-t8 dk-grid dk-cols-repeat-auto-fill-minmax-8rem-1fr dk-gap-6" role="list">${cards}</ul>
      <table class="dk-mt-10 dk-fs-13 dk-collapse"><caption class="dk-text-left dk-p-b-4">All three strategies on the same 20 edits</caption><thead><tr><th class="dk-text-left dk-fw-600 dk-p-r-12" scope="col">Strategy</th><th class="dk-text-right dk-fw-600 dk-p-r-12" scope="col">Refetches</th><th class="dk-text-right dk-fw-600" scope="col">Stale reads</th></tr></thead><tbody>${rows}</tbody></table>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
