import { h, fill, intake, run, caseMap, caseLine } from './shared.mjs';

const root = document.querySelector('[data-tool="lighthouse"]');
const out = root.querySelector('[data-out]');
const cases = caseMap(root);
const nf = new Intl.NumberFormat('en-GB');

const score = (s) => (s === null || s === undefined ? 'no score' : String(Math.round(s * 100)));
const saving = ([metric, value]) => (metric === 'CLS' ? `${metric} −${Number(value.toFixed(3))}` : `${metric} −${nf.format(Math.round(value))} ms`);

function finding(f, groups) {
  const tags = [
    f.group === 'insights' ? 'Insight' : groups[f.group] || '',
    f.mode === 'informative' ? 'Informative' : '',
    f.mode === 'error' ? 'Could not run' : '',
    f.displayValue,
    ...Object.entries(f.savings).filter(([, v]) => v > 0).map(saving),
  ].filter(Boolean);
  return h('li', { class: 'tool-finding' },
    h('h3', { class: 'tool-finding__title' }, f.title),
    tags.length && h('ul', { class: 'tool-tags', role: 'list' }, tags.map((t) => h('li', {}, t))),
    f.error && h('p', { class: 'tool-note' }, f.error),
    caseLine(cases, f.id),
    h('details', { class: 'tool-more' },
      h('summary', {}, 'What Lighthouse says'),
      h('p', {}, f.description),
      f.docs && h('p', {}, h('a', { href: f.docs, rel: 'noopener noreferrer' }, 'Lighthouse docs for ', h('code', {}, f.id)))));
}

function category(c) {
  const id = `lh-${c.id}`;
  return h('section', { class: 'tool-section', 'aria-labelledby': id },
    h('h2', { id, class: 'tool-section__title' }, c.title, ' ', h('span', { class: 'tool-section__score' }, score(c.score))),
    c.metrics.length && h('dl', { class: 'tool-facts' }, c.metrics.flatMap((m) => [h('dt', {}, m.title), h('dd', {}, m.displayValue || 'no value')])),
    c.findings.length
      ? [h('p', { class: 'tool-note' }, `${c.findings.length} to look at, in the order the report lists them.`), h('ol', { class: 'tool-findings', role: 'list' }, c.findings.map((f) => finding(f, c.groups)))]
      : h('p', { class: 'tool-note' }, 'Nothing failed in this category.'));
}

function render(r) {
  const when = r.fetchTime ? new Date(r.fetchTime).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  fill(out,
    h('dl', { class: 'tool-facts tool-facts--summary' },
      h('dt', {}, 'Page'), h('dd', { class: 'tool-break' }, r.url || 'not given'),
      h('dt', {}, 'Lighthouse'), h('dd', {}, r.version || 'unknown version'),
      r.formFactor && [h('dt', {}, 'Device'), h('dd', {}, r.formFactor === 'mobile' ? 'Mobile, simulated' : 'Desktop')],
      when && [h('dt', {}, 'Run'), h('dd', {}, when)]),
    r.runtimeError && h('p', { class: 'tool-status tool-status--bad' }, `Lighthouse could not finish this run: ${r.runtimeError}`),
    r.warnings.length && h('ul', { class: 'tool-warnings' }, r.warnings.map((w) => h('li', {}, w))),
    h('ul', { class: 'tool-scores', role: 'list' }, r.categories.map((c) => h('li', {}, h('a', { href: `#lh-${c.id}` }, h('span', {}, c.title), h('b', {}, score(c.score)))))),
    r.categories.map(category));
  out.hidden = false;
  const total = r.categories.reduce((n, c) => n + c.findings.length, 0);
  return total ? `Read the report: ${nf.format(total)} ${total === 1 ? 'finding' : 'findings'} across ${r.categories.length} categories.` : 'Read the report: nothing failed.';
}

intake(root, async (input) => render(await run('lighthouse', input)));
