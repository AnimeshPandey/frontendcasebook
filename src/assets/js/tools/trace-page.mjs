import { h, fill, intake, run, caseMap, caseLine } from './shared.mjs';
import { TEXT } from './trace.mjs';

const root = document.querySelector('[data-tool="trace"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const nf = new Intl.NumberFormat('en-GB');
const plural = (n, one, many) => `${nf.format(n)} ${n === 1 ? one : many}`;
const msOf = (n) => `${nf.format(n)} ms`;
const sec = (n) => `${(n / 1000).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`;
const brk = (text) => h('span', { class: 'tool-break' }, text);
const MAX_ROWS = 100;
const EVENT = { click: 'Click', pointerdown: 'Tap or click', pointerup: 'Tap or click', mousedown: 'Click', mouseup: 'Click', keydown: 'Key press', keyup: 'Key press', keypress: 'Key press' };
const PART = { scripting: 'Scripting', style: 'Style', layout: 'Layout', paint: 'Paint', parse: 'Parsing HTML', gc: 'Garbage collection', other: 'Other' };

const file = (url) => {
  try {
    const u = new URL(url);
    return `${u.host}${u.pathname}`;
  } catch {
    return url;
  }
};
const where = (s) => (!s ? ['no script'] : s.url ? [h('code', {}, s.name || '(anonymous)'), ' in ', brk(`${file(s.url)}${s.line != null ? `:${s.line}` : ''}`)] : [h('code', {}, s.name || '(anonymous)'), ' with no file, such as code run from the console or an extension']);
const scriptList = (list) => h('ul', { class: 'tool-why' }, list.map((s) => h('li', {}, ...where(s), `, ${msOf(s.ms)}`)));

const table = (id, caption, head, rows) => [h('p', { class: 'tool-note', id: `${id}-note` }, caption), h('div', { class: 'tool-table-wrap', role: 'region', tabindex: '0', 'aria-labelledby': id, 'aria-describedby': `${id}-note` },
  h('table', { class: 'tool-table trace-table', 'aria-describedby': `${id}-note` },
    h('thead', {}, h('tr', {}, head.map(([t, num]) => h('th', { scope: 'col', class: num ? 'tool-num' : null }, t)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((cell, i) => h(i ? 'td' : 'th', { scope: i ? null : 'row', class: head[i][1] ? 'tool-num' : null }, cell)))))))];

function phases(i) {
  const total = Math.max(1, i.inputDelay + i.processing + i.presentation);
  const part = (cls, v) => h('span', { class: cls, style: `width: ${(v / total) * 100}%` });
  return h('div', { class: 'trace-phases', 'aria-hidden': 'true' }, part('trace-phases__delay', i.inputDelay), part('trace-phases__work', i.processing), part('trace-phases__paint', i.presentation));
}

const key = () => h('ul', { class: 'trace-key', 'aria-hidden': 'true' },
  h('li', {}, h('i', { class: 'trace-phases__delay' }), 'Input delay'),
  h('li', {}, h('i', { class: 'trace-phases__work' }), 'Processing'),
  h('li', {}, h('i', { class: 'trace-phases__paint' }), 'Presentation delay'));



const COPY = {
  'slow-interaction': (f) => ({
    ...TEXT['slow-interaction'](f),
    body: h('ul', { class: 'tool-reqs' }, f.items.map((i) => h('li', { class: 'tool-req' }, h('p', { class: 'tool-req__line' }, h('b', {}, `${EVENT[i.type] || i.type} at ${sec(i.start)}`), `: ${msOf(i.duration)}`),
      h('p', { class: 'tool-note' }, `Input delay ${msOf(i.inputDelay)}, processing ${msOf(i.processing)}, presentation delay ${msOf(i.presentation)}.`)))),
  }),
  'long-task': (f, r) => ({
    ...TEXT['long-task'](f, r),
    body: h('ul', { class: 'tool-reqs' }, f.items.slice(0, 10).map((t) => h('li', { class: 'tool-req' }, h('p', { class: 'tool-req__line' }, h('b', {}, msOf(t.duration)), ` at ${sec(t.start)}`), h('p', { class: 'tool-note' }, 'Longest script: ', ...where(t.top[0]))))),
  }),
  'third-party': (f) => ({
    ...TEXT['third-party'](f),
    body: h('ul', { class: 'tool-reqs' }, f.items.map((o) => h('li', { class: 'tool-req' }, h('p', { class: 'tool-req__line' }, h('b', {}, brk(o.origin)), `: ${msOf(o.ms)} of script in ${plural(o.tasks, 'long task', 'long tasks')}`)))),
  }),
  'forced-reflow': (f, r) => ({
    ...TEXT['forced-reflow'](f, r),
    body: scriptList(f.items.slice(0, 10).map((c) => ({ ...c, ms: c.ms }))),
  }),
  lcp: ([l]) => ({
    ...TEXT['lcp']([l]),
    body: l.url ? h('p', { class: 'tool-note' }, 'Image: ', brk(l.url)) : null,
  }),
  'layout-shift': (f, r) => ({
    ...TEXT['layout-shift'](f, r),
    body: h('ul', { class: 'tool-reqs' }, f.items.slice(0, 10).map((s) => h('li', { class: 'tool-req' }, h('p', { class: 'tool-req__line' }, h('b', {}, `${s.score}`), ` at ${sec(s.start)}, ${plural(s.nodes, 'element', 'elements')} moved`)))),
  }),
};

function finding(f, r) {
  const c = COPY[f.id](f.id === 'lcp' ? f.items : f, r);
  return h('li', { class: 'tool-finding' },
    h('h3', { class: 'tool-finding__title' }, c.title),
    h('p', { class: 'tool-note' }, c.why),
    h('p', { class: 'tool-note' }, h('b', {}, 'Fix: '), c.fix),
    caseLine(cases, f.id),
    c.body ? h('details', { class: 'tool-more' }, h('summary', {}, 'Which ones'), c.body) : null);
}

function interaction(i) {
  return h('li', { class: 'tool-finding' },
    h('h3', { class: 'tool-finding__title' }, `${EVENT[i.type] || i.type} at ${sec(i.start)}: ${msOf(i.duration)}`),
    phases(i),
    h('dl', { class: 'tool-facts' },
      h('dt', {}, 'Input delay'), h('dd', {}, msOf(i.inputDelay)),
      h('dt', {}, 'Processing'), h('dd', {}, msOf(i.processing)),
      h('dt', {}, 'Presentation delay'), h('dd', {}, msOf(i.presentation)),
      i.style || i.layout ? [h('dt', {}, 'Style and layout'), h('dd', {}, `${msOf(i.style)} style, ${msOf(i.layout)} layout, while handlers ran`)] : null),
    i.scripts.length ? [h('p', { class: 'tool-note' }, 'What ran:'), scriptList(i.scripts)] : null,
    i.blockedBy.length ? [h('p', { class: 'tool-note' }, 'Still running when it began:'), h('ul', { class: 'tool-why' }, i.blockedBy.map((b) => h('li', {}, `A ${msOf(b.duration)} task, ${msOf(b.overlap)} of it after the input: `, ...where(b.top))))] : null);
}

function render(r) {
  const m = r.metrics;
  fill($('[data-facts]'),
    r.page ? [h('dt', {}, 'Page'), h('dd', {}, brk(r.page))] : null,
    h('dt', {}, 'Recorded'), h('dd', {}, sec(r.span)),
    h('dt', {}, 'Main thread busy'), h('dd', {}, `${msOf(r.busy)}${r.span ? `, ${Math.round((r.busy / r.span) * 100)}% of the trace` : ''}`),
    h('dt', {}, 'Blocking time'), h('dd', {}, msOf(r.blocking)),
    h('dt', {}, 'FCP'), h('dd', {}, m.fcp == null ? 'Not in this trace' : sec(m.fcp)),
    h('dt', {}, 'LCP'), h('dd', {}, m.lcp ? `${sec(m.lcp.ms)}${m.lcp.type ? `, ${m.lcp.type}` : ''}` : 'Not in this trace'),
    h('dt', {}, 'CLS'), h('dd', {}, `${m.cls.score}${m.cls.shifts ? `, ${plural(m.cls.shifts, 'shift', 'shifts')}` : ''}`),
    h('dt', {}, 'Slowest interaction'), h('dd', {}, m.inp ? `${msOf(m.inp.duration)}, ${EVENT[m.inp.type] || m.inp.type}` : 'None in this trace'));
  fill($('[data-findings]'), r.findings.map((f) => finding(f, r)));
  $('[data-none]').hidden = r.findings.length > 0;
  fill($('[data-interactions]'), r.interactions.length
    ? [key(), h('ol', { class: 'tool-findings' }, r.interactions.slice(0, MAX_ROWS).map(interaction)), caseLine(cases, 'slow-interaction')]
    : h('p', { class: 'tool-note' }, 'No taps, clicks or key presses in this trace. Record while you use the page to see them.'));
  fill($('[data-tasks]'), r.longTasks.length
    ? [table('trace-tasks', r.longTasks.length > MAX_ROWS ? `The ${MAX_ROWS} longest of ${plural(r.longTasks.length, 'long task', 'long tasks')}.` : `${plural(r.longTasks.length, 'long task', 'long tasks')}, longest first.`,
      [['Started'], ['Took', true], ['Over 50 ms', true], ['Where the time went'], ['Longest script']],
      r.longTasks.slice(0, MAX_ROWS).map((t) => [sec(t.start), msOf(t.duration), msOf(t.over),
        h('ul', { class: 'trace-parts' }, Object.entries(t.parts).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => h('li', {}, `${PART[k]} ${msOf(v)}`))),
        t.top[0] ? [...where(t.top[0]), `, ${msOf(t.top[0].ms)}`] : 'no script'])), caseLine(cases, 'long-task')]
    : h('p', { class: 'tool-note' }, 'No task on the main thread took over 50 ms.'));
  fill($('[data-reflows]'), r.reflows.count
    ? [table('trace-reflows', `${plural(r.reflows.count, 'forced reflow', 'forced reflows')}, ${msOf(r.reflows.ms)} in all, by the function that asked.`,
      [['Function'], ['File'], ['Times', true], ['Time', true]],
      r.reflows.callers.slice(0, MAX_ROWS).map((c) => [h('code', {}, c.name || '(anonymous)'), c.url ? brk(`${file(c.url)}${c.line != null ? `:${c.line}` : ''}`) : '–', nf.format(c.count), msOf(c.ms)])), caseLine(cases, 'forced-reflow')]
    : h('p', { class: 'tool-note' }, 'No script asked for style or layout while it ran.'));
  const win = m.cls.window;
  fill($('[data-shifts]'), r.shifts.length
    ? [table('trace-shifts', `${plural(r.shifts.length, 'shift', 'shifts')} with no recent input.${win ? ` The CLS window runs from ${sec(win[0])} to ${sec(win[1])}.` : ''}`,
      [['At'], ['Score', true], ['Elements moved', true], ['In the CLS window']],
      r.shifts.slice(0, MAX_ROWS).map((s) => [sec(s.start), String(s.score), nf.format(s.nodes), win && s.start >= win[0] && s.start <= win[1] ? 'Yes' : 'No'])), caseLine(cases, 'layout-shift')]
    : h('p', { class: 'tool-note' }, 'Nothing moved without input.'));
  $('[data-out]').hidden = false;
  return `Read the trace: ${plural(r.interactions.length, 'interaction', 'interactions')}, ${plural(r.longTasks.length, 'long task', 'long tasks')}, ${r.findings.length ? plural(r.findings.length, 'kind of finding', 'kinds of finding') : 'nothing over the limits'}.`;
}

intake(root, async (data) => render(await run('trace', data)));
