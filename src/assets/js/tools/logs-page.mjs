import { h, fill, intake, run, caseMap, virtualList } from './shared.mjs';
import { LEVELS } from './logs.mjs';

const root = document.querySelector('[data-tool="logs"]');
const out = root.querySelector('[data-out]');
const { signatures, cases, errorsPage } = caseMap(root);
const nf = new Intl.NumberFormat('en-GB');
const LABEL = { fatal: 'Fatal', error: 'Error', warn: 'Warning', info: 'Info', debug: 'Debug', trace: 'Trace', other: 'No level' };
const when = (t, withDay = true) => (t == null ? 'no time' : new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...(withDay ? { day: 'numeric', month: 'short' } : {}), hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(t));
const span = (ms) => (ms % 3600000 === 0 ? `${ms / 3600000} hour${ms === 3600000 ? '' : 's'}` : ms % 60000 === 0 ? `${ms / 60000} minute${ms === 60000 ? '' : 's'}` : `${ms / 1000} second${ms === 1000 ? '' : 's'}`);
const els = Object.fromEntries(['facts', 'timeline', 'axis', 'levels', 'when', 'query', 'linked', 'shown', 'list', 'dialog', 'dialog-title', 'dialog-body'].map((k) => [k, root.querySelector(`[data-${k}]`)]));

let data = null;
let shown = [];
const list = virtualList(els.list, (i) => row(shown[i]));

function bucketCount(g, b) {
  if (b < 0) return g.count;
  const hit = g.buckets.find(([i]) => i === b);
  return hit ? hit[1] : 0;
}

function row({ g, n }) {
  const text = g.fp ?? 'Other messages, past the group limit';
  return h('div', { class: 'tool-row' },
    h('button', { type: 'button', class: `tool-row__btn tool-row__btn--${g.level}` },
      h('span', { class: 'tool-row__top' },
        h('b', { class: 'tool-row__count' }, nf.format(n)),
        h('span', { class: `tool-level tool-level--${g.level}` }, LABEL[g.level]),
        h('span', { class: 'tool-row__text' }, text)),
      h('span', { class: 'tool-row__meta' },
        g.first == null ? 'No time' : `${when(g.first)} to ${when(g.last)}`,
        g.slug && cases[g.slug] ? ` · Case: ${cases[g.slug].title}` : '')));
}

function apply() {
  const levels = new Set([...els.levels.querySelectorAll('input:checked')].map((c) => c.value));
  const q = els.query.value.trim().toLowerCase();
  const b = Number(els.when.value);
  const linked = els.linked.checked;
  shown = [];
  let entries = 0;
  for (const g of data.groups) {
    if (!levels.has(g.level) || (linked && !g.slug)) continue;
    if (q && !`${g.fp ?? ''}\n${g.samples[0]?.text ?? ''}`.toLowerCase().includes(q)) continue;
    const n = bucketCount(g, b);
    if (!n) continue;
    shown.push({ g, n });
    entries += n;
  }
  if (b >= 0) shown.sort((x, y) => LEVELS.indexOf(x.g.level) - LEVELS.indexOf(y.g.level) || y.n - x.n);
  els.shown.textContent = `Showing ${nf.format(shown.length)} of ${nf.format(data.groups.length)} groups: ${nf.format(entries)} ${entries === 1 ? 'entry' : 'entries'}.`;
  for (const [i, bar] of [...els.timeline.children].entries()) bar.classList.toggle('is-on', b === i);
  list.set(shown.length);
}

function open({ g, n }) {
  const c = g.slug && cases[g.slug];
  fill(els['dialog-title'], g.fp ?? 'Other messages, past the group limit');
  fill(els['dialog-body'],
    h('dl', { class: 'tool-facts' },
      h('dt', {}, 'Level'), h('dd', {}, LABEL[g.level]),
      h('dt', {}, 'Entries'), h('dd', {}, Number(els.when.value) >= 0 ? `${nf.format(n)} in this time, ${nf.format(g.count)} in all` : nf.format(g.count)),
      h('dt', {}, 'First'), h('dd', {}, when(g.first)),
      h('dt', {}, 'Last'), h('dd', {}, when(g.last))),
    c ? h('p', { class: 'tool-case' }, 'Case: ', h('a', { href: c.url }, c.title)) : h('p', { class: 'tool-case tool-case--none' }, 'No case matches this message yet.'),
    c && errorsPage.includes(g.slug) ? h('p', { class: 'tool-note' }, h('a', { href: `/errors/#e-${g.slug}` }, 'Find it on the errors page'), ' with the other symptoms that case explains.') : null,
    h('h3', { class: 'tool-dialog__sub' }, g.samples.length < g.count ? `The first ${g.samples.length} lines` : g.samples.length === 1 ? 'The line' : 'The lines'),
    h('ol', { class: 'tool-samples-list' }, g.samples.map((s) => h('li', {}, h('p', { class: 'tool-note' }, `Line ${nf.format(s.line)}`), h('pre', { class: 'tool-code' }, s.text)))));
  els.dialog.showModal();
}

function timeline({ timeline: t, untimed }) {
  const max = Math.max(1, ...t.bins.map((b) => Object.values(b).reduce((a, c) => a + c, 0)));
  fill(els.timeline, t.bins.map((b, i) => h('div', { class: 'tool-bar', 'data-i': i },
    LEVELS.filter((l) => b[l]).map((l) => {
      const s = h('span', { class: `tool-bar__part tool-bar__part--${l}` });
      s.style.height = `${(b[l] / max) * 100}%`;
      return s;
    }))));
  els.timeline.style.setProperty('--bars', Math.max(1, t.bins.length));
  els.timeline.parentElement.hidden = !t.bins.length;
  els.when.parentElement.hidden = !t.bins.length;
  fill(els.axis, t.bins.length ? `${when(t.start)} to ${when(t.start + t.step * t.bins.length)} UTC. Each bar is ${span(t.step)}; the tallest holds ${nf.format(max)} entries.${untimed ? ` ${nf.format(untimed)} entries have no time and are left off.` : ''}` : '');
  fill(els.when, h('option', { value: -1 }, 'All times'), t.bins.map((b, i) => {
    const total = Object.values(b).reduce((a, c) => a + c, 0);
    return total ? h('option', { value: i }, `${when(t.start + i * t.step)} to ${when(t.start + (i + 1) * t.step, false)}: ${nf.format(total)}`) : null;
  }));
}

function render(r, name) {
  if (!r.entries) throw new Error('there are no log lines in it.');
  data = r;
  fill(els.facts,
    h('dt', {}, 'File'), h('dd', {}, name),
    h('dt', {}, 'Lines'), h('dd', {}, nf.format(r.lines)),
    h('dt', {}, 'Entries'), h('dd', {}, nf.format(r.entries), r.lines > r.entries ? ` (the other lines are blank or stack lines)` : ''),
    h('dt', {}, 'Groups'), h('dd', {}, nf.format(r.groups.length), r.overflow ? `, with ${nf.format(r.overflow)} entries past the 5,000 group limit in an "Other" group` : ''),
    r.timeline.bins.length ? [h('dt', {}, 'From'), h('dd', {}, `${when(r.timeline.start)} UTC`)] : null);
  timeline(r);
  fill(els.levels, h('legend', {}, 'Levels'), LEVELS.filter((l) => r.levels[l]).map((l) =>
    h('label', { class: 'tool-check' }, h('input', { type: 'checkbox', value: l, checked: true }), ` ${LABEL[l]} `, h('span', { class: 'tool-check__n' }, nf.format(r.levels[l])))));
  els.query.value = '';
  els.linked.checked = false;
  out.hidden = false;
  apply();
  const errors = (r.levels.error || 0) + (r.levels.fatal || 0);
  const n = (x, one, many) => `${nf.format(x)} ${x === 1 ? one : many}`;
  const err = !errors ? '' : errors === r.entries ? (errors === 1 ? ', an error' : ', all of them errors') : `, ${nf.format(errors)} of them ${errors === 1 ? 'an error' : 'errors'}`;
  return `Read ${name}: ${n(r.entries, 'entry', 'entries')} in ${n(r.groups.length, 'group', 'groups')}${err}.`;
}

let timer = 0;
els.query.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(apply, 150);
});
for (const el of [els.levels, els.when, els.linked]) el.addEventListener('change', apply);
els.timeline.addEventListener('click', (e) => {
  const bar = e.target.closest('[data-i]');
  if (!bar) return;
  els.when.value = els.when.value === bar.dataset.i ? '-1' : bar.dataset.i;
  if (els.when.value === '') els.when.value = '-1';
  apply();
});
els.list.addEventListener('click', (e) => {
  const r = e.target.closest('[data-i]');
  if (r) open(shown[Number(r.dataset.i)]);
});
els.dialog.querySelector('[data-close]').addEventListener('click', () => els.dialog.close());

intake(root, async (input, name) => {
  const status = root.querySelector('[data-status]');
  const result = await run('logs', { data: input, gzip: /\.gz$/i.test(name), signatures }, ({ read, total }) => {
    status.textContent = `Reading ${name}: ${(read / 1048576).toFixed(0)} MB${total ? ` of ${(total / 1048576).toFixed(0)} MB` : ''}…`;
  });
  return render(result, name);
});
