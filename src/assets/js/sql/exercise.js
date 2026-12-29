// Turns the empty exercise boxes of a guide into SQL editors. The page reads fully without this file.

const page = document.querySelector('[data-sql-set]');
const TIME_MS = 3000;
const SHOWN = 20;
// The same store as the lessons, so a saved progress file carries your queries too.
const KEY = 'casebook-dsa-v1';

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const keep = (set, id, code) => {
  const all = saved();
  all[`sql/${set}`] = { ...all[`sql/${set}`], [id]: code };
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* Private browsing: nothing is kept. */ }
};

// Each run gets a new worker, so nothing one query changes in SQLite can affect the next.
function start() {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    const fail = (message) => { worker.terminate(); reject(new Error(message)); };
    worker.onerror = () => fail('SQLite could not be loaded. Check the connection and try again.');
    worker.onmessage = ({ data }) => (data.ready ? resolve(worker) : fail(data.failed));
  });
}

let queue = Promise.resolve();
function ask(message) {
  const turn = queue.then(async () => {
    const worker = await start();
    return new Promise((resolve, reject) => {
      const end = (settle, value) => { clearTimeout(timer); worker.terminate(); settle(value); };
      const timer = setTimeout(() => end(reject, new Error(`Still running after ${TIME_MS} ms, so it was stopped.`)), TIME_MS);
      worker.onmessage = ({ data }) => (data.error ? end(reject, new Error(data.error)) : end(resolve, data.result));
      worker.postMessage(message);
    });
  });
  queue = turn.catch(() => {});
  return turn;
}

const table = (label, { columns, rows }) => {
  const head = el('tr', {}, ...columns.map((name) => el('th', { scope: 'col', textContent: name })));
  const body = rows.slice(0, SHOWN).map((row) => el('tr', {}, ...row.map((value) => el('td', { textContent: value === null ? 'NULL' : String(value) }))));
  const more = rows.length > SHOWN ? ` (first ${SHOWN} of ${rows.length})` : '';
  return el('div', { className: 'sql-result', tabIndex: 0 }, el('table', {}, el('caption', { textContent: `${label}: ${rows.length === 1 ? '1 row' : `${rows.length} rows`}${more}` }), el('thead', {}, head), el('tbody', {}, ...body)));
};

function show(out, exercise, result) {
  if (exercise.plan) {
    const summary = result.reason ?? (result.pass ? 'Passed. The plan uses an index and does not sort.' : 'Not yet. The plan still reads the whole table or sorts afterwards.');
    out.replaceChildren(el('p', { className: 'lesson-status', textContent: summary }), el('ul', { className: 'lesson-results' }, ...result.steps.map((step) => el('li', { textContent: `Plan: ${step}` }))));
    return;
  }
  if (exercise.check) {
    const summary = result.reason ?? 'Passed. The table ends up right in every case.';
    const tables = [result.got && table('Table afterwards', result.got), !result.pass && result.want && table('Expected', result.want)].filter(Boolean);
    out.replaceChildren(el('p', { className: 'lesson-status', textContent: summary }), ...tables);
    return;
  }
  const summary = result.pass ? 'Passed on both sets of rows.'
    : result.moreRows ? 'Right on the rows shown, but not when more are added.'
    : 'Not yet. Compare your rows with the expected ones.';
  out.replaceChildren(el('p', { className: 'lesson-status', textContent: summary }), table('Your result', result.got), ...(result.pass ? [] : [table('Expected', result.want)]));
}

function editor(host, set, exercise) {
  const box = el('textarea', { rows: 9, spellcheck: false, autocapitalize: 'off', autocomplete: 'off', value: saved()[`sql/${set.slug}`]?.[exercise.id] ?? exercise.starter });
  const out = el('div', { className: 'lesson-out' });
  out.setAttribute('role', 'status');
  let latest = 0;
  const run = async () => {
    const mine = (latest += 1);
    keep(set.slug, exercise.id, box.value);
    out.replaceChildren(el('p', { className: 'lesson-status', textContent: 'Running. The first run downloads SQLite.' }));
    try {
      const result = await ask({ exercise, schema: set.schema, code: box.value });
      if (mine === latest) show(out, exercise, result);
    } catch (error) {
      if (mine === latest) out.replaceChildren(el('p', { className: 'lesson-status', textContent: error.message }));
    }
  };
  box.addEventListener('keydown', (event) => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); run(); } });
  host.replaceChildren(
    el('label', { className: 'lesson-editor' }, `SQL for: ${exercise.title}`, box),
    el('button', { type: 'button', className: 'lesson-button', textContent: 'Run the query', onclick: run }),
    el('button', { type: 'button', className: 'lesson-button lesson-button--quiet', textContent: 'Start again', onclick: () => { box.value = exercise.starter; keep(set.slug, exercise.id, box.value); out.replaceChildren(); } }),
    out,
  );
}

if (page) {
  const { default: set } = await import(`../sql-sets/${page.dataset.sqlSet}.mjs`);
  for (const host of page.querySelectorAll('[data-sql]')) {
    const exercise = set.exercises.find((item) => item.id === host.dataset.sql);
    if (exercise) editor(host, set, exercise);
  }
}
