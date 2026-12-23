import { h, fill, intake, run, caseMap, caseLine, size } from './shared.mjs';
import { overBudget, DEFAULT_KB } from './bundle.mjs';

const root = document.querySelector('[data-tool="bundle"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const nf = new Intl.NumberFormat('en-GB');
const plural = (n, one, many) => `${nf.format(n)} ${n === 1 ? one : many}`;
const label = (c) => (/^\d+$/.test(c.name) ? `Chunk ${c.name}` : c.name);
const pkgName = (p) => (p.version ? `${p.name}@${p.version}` : p.name);
const list = (items, render) => h('ul', { class: 'tool-reqs' }, items.map((x) => h('li', { class: 'tool-req' }, render(x))));
const line = (...kids) => h('p', { class: 'tool-req__line' }, ...kids);
const brk = (text) => h('span', { class: 'tool-break' }, text);
let result = null;

const COPY = {
  'big-chunk': (f, kb) => ({
    title: `${plural(f.items.length, 'chunk', 'chunks')} over ${nf.format(kb)} KB`,
    why: `Each one is downloaded, parsed and compiled before its code can run. ${f.items.filter((c) => c.initial).length ? `${plural(f.items.filter((c) => c.initial).length, 'loads', 'load')} on first page load.` : 'They load only when your code asks for them, so they slow the screen that needs them.'}`,
    fix: 'Split it where the import graph allows, load rarely used parts with import(), and put the limit in CI so the next increase fails the build.',
    body: list(f.items, (c) => [line(h('b', {}, size(c.bytes)), ' ', brk(label(c))), h('p', { class: 'tool-note' }, `${c.initial ? 'Loads on first page load' : 'Loads on demand'}, ${plural(c.modules, 'module', 'modules')}${c.gzip != null ? `, ${size(c.gzip)} gzipped` : ''}`)]),
  }),
  'vendor-chunk': (f) => ({
    title: 'A catch-all vendor chunk on first page load',
    why: 'Every page downloads all of it, and any dependency update changes its hash, so returning visitors download the whole chunk again.',
    fix: 'Remove the catch-all rule and let the bundler split by the import graph. Group by hand only what every route needs and rarely changes, such as React.',
    body: list(f.items, (c) => line(h('b', {}, size(c.bytes)), ' ', brk(label(c)))),
  }),
  duplicate: (f) => ({
    title: `${plural(f.items.length, 'package ships', 'packages ship')} more than once`,
    why: 'Each copy ships its own code, usually because two dependencies ask for different versions. A library that keeps state, such as a store or a context, also gets two separate copies of that state.',
    fix: 'Run npm ls with the package name, or pnpm why, to see who asks for which. Then align the versions, or force one with overrides (npm), resolutions (Yarn) or pnpm.overrides if the versions are compatible.',
    body: list(f.items, (d) => [line(h('b', {}, d.name), ` ${plural(d.copies.length, 'copy', 'copies')}, ${size(d.bytes)} in all`),
      h('ul', { class: 'tool-why' }, d.copies.map((c) => h('li', {}, `${c.version ? `Version ${c.version}` : 'Unknown version'}, ${size(c.bytes)}, imported by `, brk(c.importers.join(', ') || 'nothing in this report'))))]),
  }),
  'one-import': (f) => ({
    title: 'One or two imports bring in a whole library',
    why: 'Importing from a package\'s main entry can pull in every file it re-exports, unless the bundler knows the rest has no side effects.',
    fix: 'Import from a narrower entry, such as one function or one locale file, and check whether the package declares "sideEffects": false.',
    body: list(f.items, (p) => [line(h('b', {}, pkgName(p)), ` ${plural(p.files, 'file', 'files')}, ${size(p.bytes)}`), h('p', { class: 'tool-note' }, `From ${plural(p.importers.length, 'import', 'imports')}: `, brk(p.importers.join(', ')))]),
  }),
  'side-effects': (f) => ({
    title: 'Files kept although nothing from them is used',
    why: 'webpack reports which exports your code uses. These files ship with none of theirs used. With no "sideEffects" field, a bundler must assume that importing a file does something, so it keeps every file the package entry imports.',
    fix: 'In your own packages, add "sideEffects": false to package.json, or list only the files that do have side effects. For other packages, import the files you use directly.',
    body: list(f.items, (p) => [line(h('b', {}, pkgName(p)), ` ${plural(p.unusedFiles, 'file', 'files')} unused, ${size(p.unusedBytes)}`),
      p.provided ? h('p', { class: 'tool-note' }, `${nf.format(p.used.length)} of its ${plural(p.provided.length, 'export', 'exports')} used: `, brk(p.used.join(', ') || 'none')) : null]),
  }),
};

function finding(f, kb) {
  const c = COPY[f.id](f, kb);
  return h('li', { class: 'tool-finding' },
    h('h3', { class: 'tool-finding__title' }, c.title),
    h('p', { class: 'tool-note' }, c.why),
    h('p', { class: 'tool-note' }, h('b', {}, 'Fix: '), c.fix),
    caseLine(cases, f.id),
    h('details', { class: 'tool-more' }, h('summary', {}, 'Which ones'), c.body));
}

const table = (id, caption, head, rows) => h('div', { class: 'tool-table-wrap', role: 'region', tabindex: '0', 'aria-labelledby': id },
  h('table', { class: 'tool-table' }, h('caption', { class: 'tool-note' }, caption),
    h('thead', {}, h('tr', {}, head.map(([t, num]) => h('th', { scope: 'col', class: num ? 'tool-num' : null }, t)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((cell, i) => h(i ? 'td' : 'th', { scope: i ? null : 'row', class: head[i][1] ? 'tool-num' : null }, cell)))))));

function kb() {
  const v = Number($('[data-kb]').value);
  return Number.isFinite(v) && v > 0 ? v : DEFAULT_KB;
}

function drawFindings() {
  const k = kb();
  const findings = result.findings.filter((f) => f.id !== 'big-chunk');
  const big = overBudget(result.chunks, k);
  if (big.length) findings.unshift({ id: 'big-chunk', items: big });
  fill($('[data-findings]'), findings.map((f) => finding(f, k)));
  $('[data-none]').hidden = findings.length > 0;
  return findings.length;
}

function render(r) {
  result = r;
  const gz = r.largest.some((x) => x.gzip != null);
  fill($('[data-facts]'),
    h('dt', {}, 'Report'), h('dd', {}, r.tool),
    h('dt', {}, 'Chunks'), h('dd', {}, `${nf.format(r.chunkCount)}, ${size(r.totalBytes)} in all`),
    h('dt', {}, 'Modules shipped'), h('dd', {}, `${nf.format(r.moduleCount)}, from ${plural(r.packageCount, 'package', 'packages')}`),
    h('dt', {}, 'Not in the output'), h('dd', {}, plural(r.removedCount, 'module', 'modules')),
    h('dt', {}, 'Sizes'), h('dd', {}, r.notes.join(' ')),
    r.skipped ? [h('dt', {}, 'Skipped'), h('dd', {}, `${plural(r.skipped, 'character', 'characters')} of log output before the JSON`)] : null);
  $('[data-kb-note]').textContent = `Compared against the ${r.sizes.chunk}.`;
  const n = drawFindings();
  fill($('[data-largest]'), table('bundle-largest', `The ${plural(r.largest.length, 'largest module', 'largest modules')}, by ${r.sizes.module}.`,
    [['Module'], ['Size', true], ...(gz ? [['Gzipped', true]] : []), ['Chunk']],
    r.largest.map((x) => [brk(x.short), size(x.bytes), ...(gz ? [x.gzip != null ? size(x.gzip) : '–'] : []), brk(x.chunks.map((c) => label({ name: c })).join(', '))])), caseLine(cases, 'largest'));
  fill($('[data-packages]'), r.packages.length
    ? table('bundle-packages', `${plural(r.packages.length, 'package', 'packages')}, largest first. "One import" means a single file outside the package imports it.`,
      [['Package'], ['Size', true], ['Files', true], ['Imported from']],
      r.packages.map((p) => [brk(pkgName(p)), size(p.bytes), nf.format(p.files), [p.importers.length === 1 ? h('b', {}, 'One import: ') : null, brk(p.importers.join(', ') || '–')]]))
    : h('p', { class: 'tool-note' }, 'No modules from node_modules in this report.'));
  fill($('[data-removed]'), r.removed.length
    ? [list(r.removed, (x) => [line(h('b', {}, x.name ? pkgName(x) : 'Your own code'), ` ${plural(x.files, 'file', 'files')}${x.sized ? `, ${size(x.bytes)} of input` : ''}`), h('p', { class: 'tool-note' }, brk(`${x.examples.join(', ')}${x.files > x.examples.length ? ', …' : ''}`))]),
      r.format === 'visualizer' ? h('p', { class: 'tool-note' }, 'The visualizer lists these modules with no size.') : null, caseLine(cases, 'removed')]
    : h('p', { class: 'tool-note' }, r.format === 'webpack' ? 'Nothing: no module was left out. Check the stats include orphan modules (stats: { orphanModules: true }).' : 'Nothing: every module in the input reached the output.'));
  fill($('[data-chunks]'), table('bundle-chunks', `${plural(r.chunks.length, 'chunk', 'chunks')}, by ${r.sizes.chunk}.`,
    [['Chunk'], ['Size', true], ['Modules', true], ['Loads']],
    r.chunks.map((c) => [brk(c.files.length && c.files[0] !== c.name ? `${label(c)} (${c.files.join(', ')})` : label(c)), size(c.bytes), nf.format(c.modules), c.initial ? 'On first page load' : 'On demand'])));
  $('[data-out]').hidden = false;
  return `Read the ${r.tool} report: ${plural(r.chunkCount, 'chunk', 'chunks')}, ${plural(r.moduleCount, 'module', 'modules')}, ${n ? plural(n, 'kind of finding', 'kinds of finding') : 'nothing to fix'}.`;
}

$('[data-kb]').addEventListener('input', () => {
  if (!result) return;
  const n = drawFindings();
  $('[data-status]').textContent = `Flagging chunks over ${nf.format(kb())} KB: ${n ? plural(n, 'kind of finding', 'kinds of finding') : 'nothing to fix'}.`;
});

intake(root, async (data) => render(await run('bundle', data)));
