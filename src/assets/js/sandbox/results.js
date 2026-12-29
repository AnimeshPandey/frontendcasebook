// One results panel for every runtime. A runtime hands back this shape and nothing else:
//   { status: 'passed' | 'failed' | 'error', summary, items: [{ text, detail? }], tables: [{ label, columns, rows }] }
const SHOWN = 20;

export const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

function table({ label, columns, rows }) {
  const head = el('tr', {}, ...columns.map((name) => el('th', { scope: 'col', textContent: name })));
  const body = rows.slice(0, SHOWN).map((row) => el('tr', {}, ...row.map((value) => el('td', { textContent: value === null ? 'NULL' : String(value) }))));
  const count = rows.length === 1 ? '1 row' : `${rows.length} rows`;
  const more = rows.length > SHOWN ? ` (first ${SHOWN} of ${rows.length})` : '';
  return el('div', { className: 'sql-result', tabIndex: 0 }, el('table', {}, el('caption', { textContent: `${label}: ${count}${more}` }), el('thead', {}, head), el('tbody', {}, ...body)));
}

export function render(out, { summary, items = [], tables = [] }) {
  const line = ({ text, detail }) => el('li', {}, text, ...(detail ? [el('span', { className: 'lesson-detail' }, ` ${detail}`)] : []));
  out.replaceChildren(
    el('p', { className: 'lesson-status', textContent: summary }),
    ...(items.length ? [el('ul', { className: 'lesson-results' }, ...items.map(line))] : []),
    ...tables.map(table),
  );
}
