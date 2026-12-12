import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';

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
    <p style="margin:0;font-size:13px;">A task tracker with 12 screens mounted, each reading from one shared query cache. The script makes 20 edits on the server: renames, ticks, moves, adds and deletes. ${strategy === 'tags' ? 'Each query lists the tags its data contains; each edit names the tags it changes; the cache refetches only queries whose tags overlap.' : 'Edits succeed on the server, and nothing tells the cache.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Run 20 edits</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = runCache(strategy);
    const all = { none: runCache('none'), everything: runCache('everything'), tags: runCache('tags') };
    const cards = SCREENS.map((q, i) => `<li style="padding:6px 8px;border-radius:6px;border:1px solid ${r.stale[i] ? BAD : 'var(--casebook-border)'};font-size:12px;"><strong>${q.name}</strong><br>${r.stale[i] ? `<span style="color:${BAD};">✗ stale</span>` : `<span style="color:${OK};">✓ current</span>`}, ${r.perScreen[i]} refetch${r.perScreen[i] === 1 ? '' : 'es'}</li>`).join('');
    const rows = [['Refetch nothing', all.none], ['Refetch everything', all.everything], ['Refetch by tag', all.tags]]
      .map(([k, v]) => `<tr><th scope="row" style="text-align:left;font-weight:400;padding:2px 12px 2px 0;">${k}</th><td style="text-align:right;padding-right:12px;font-variant-numeric:tabular-nums;">${v.refetches}</td><td style="text-align:right;font-variant-numeric:tabular-nums;">${v.staleReads}</td></tr>`).join('');
    const staleNow = r.stale.filter(Boolean).length;
    vp.querySelector('[data-out]').innerHTML = `${strategy === 'tags'
      ? `<strong style="color:${OK};">0 of 12 screens stale after ${r.refetches} refetches.</strong> Refetching every screen after every edit would also leave none stale, at ${all.everything.refetches} refetches.`
      : `<strong style="color:${BAD};">${staleNow} of 12 screens show old data.</strong> Over the run, screens showed data the server had already changed ${r.staleReads} times.`}
      <ul role="list" style="list-style:none;padding:0;margin:8px 0 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(8rem,1fr));gap:6px;">${cards}</ul>
      <table style="margin-top:10px;font-size:13px;border-collapse:collapse;"><caption style="text-align:left;padding-bottom:4px;">All three strategies on the same 20 edits</caption><thead><tr><th scope="col" style="text-align:left;font-weight:600;padding-right:12px;">Strategy</th><th scope="col" style="text-align:right;font-weight:600;padding-right:12px;">Refetches</th><th scope="col" style="text-align:right;font-weight:600;">Stale reads</th></tr></thead><tbody>${rows}</tbody></table>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
