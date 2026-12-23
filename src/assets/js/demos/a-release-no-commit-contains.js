import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const REPO = 'https://github.com/acme/ui';
export const WORKFLOW = '.github/workflows/release.yml';
export const REVIEWERS = ['Teodor', 'Anika', 'Kasper'];

const BTN = 'export function Button() {}';
const PAD = '.btn { padding: 8px 16px; }';
const RING = '.btn:focus-visible { outline: 2px solid currentColor; }';
const DEBUG = '.btn { outline: 2px solid red; }';
const TIP = 'export function Tooltip() {}';
const ESC = 'tooltip.closeOnEscape = true;';
const PICKER = 'export function DatePicker() {}';

// a9d3b60 is the unmerged feature/date-picker branch.
export const COMMITS = {
  '3f9c1a2': { 'button.css': [PAD], 'button.js': [BTN] },
  '7d41e0b': { 'button.css': [PAD, RING], 'button.js': [BTN] },
  'b52e9d4': { 'button.css': [PAD, RING], 'button.js': [BTN], 'tooltip.js': [TIP] },
  'c0e7f19': { 'button.css': [PAD, RING], 'button.js': [BTN], 'tooltip.js': [TIP, ESC] },
  'a9d3b60': { 'button.css': [PAD, RING], 'button.js': [BTN], 'date-picker.js': [PICKER], 'tooltip.js': [TIP] },
};
export const TAGS = { 'v4.2.0': '3f9c1a2', 'v4.2.1': '7d41e0b', 'v4.3.0': 'b52e9d4', 'v4.3.1': 'c0e7f19' };

export const RELEASES = [
  { version: '4.2.0', by: 'Anika', note: 'a clean checkout of v4.2.0', laptop: { checkout: '3f9c1a2' } },
  { version: '4.2.1', by: 'Kasper', note: 'a debug line in button.css, never committed', laptop: { checkout: '7d41e0b', uncommitted: { 'button.css': [DEBUG] } } },
  { version: '4.3.0', by: 'Anika', note: 'feature/date-picker still checked out', laptop: { checkout: 'a9d3b60' } },
  { version: '4.3.1', by: 'Kasper', note: 'dist/ built before pulling the Escape fix', laptop: { checkout: 'c0e7f19', builtFrom: 'b52e9d4' } },
];

export function build(src) {
  const names = Object.keys(src).sort();
  const pick = (ext) => names.filter((n) => n.endsWith(ext)).flatMap((n) => src[n]);
  return { 'dist/ui.css': pick('.css'), 'dist/ui.js': pick('.js') };
}

const pack = (version, src) => ({ 'package.json': [`"version": "${version}"`], ...build(src) });
export const tagBuild = (version) => pack(version, COMMITS[TAGS[`v${version}`]]);

export function workingTree({ checkout, uncommitted = {} }) {
  const tree = { ...COMMITS[checkout] };
  for (const [file, lines] of Object.entries(uncommitted)) tree[file] = [...(tree[file] || []), ...lines];
  return tree;
}

export const laptopTarball = (r) => pack(r.version, r.laptop.builtFrom ? COMMITS[r.laptop.builtFrom] : workingTree(r.laptop));

export function diff(a, b) {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].sort().map((file) => ({
    file,
    extra: (a[file] || []).filter((l) => !(b[file] || []).includes(l)),
    missing: (b[file] || []).filter((l) => !(a[file] || []).includes(l)),
  })).filter((d) => d.extra.length || d.missing.length);
}

// A toy FNV-1a hash standing in for the tarball's SHA-512.
export function digest(files) {
  let h = 0x811c9dc5;
  for (const ch of JSON.stringify(Object.entries(files).sort())) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

export function publish(r, mode, i = 0) {
  const tag = `v${r.version}`;
  if (mode === 'broken') return { version: r.version, tag, files: laptopTarball(r), provenance: null, signed: true };
  const files = pack(r.version, COMMITS[TAGS[tag]]);
  return {
    version: r.version, tag, files, signed: true,
    approvedBy: REVIEWERS.find((p) => p !== r.by),
    provenance: { repository: REPO, workflow: WORKFLOW, commit: TAGS[tag], run: 210 + i, digest: digest(files) },
  };
}

export function check(p) {
  const diffs = diff(p.files, tagBuild(p.version));
  const traced = Boolean(p.provenance && p.provenance.commit === TAGS[p.tag] && p.provenance.digest === digest(p.files));
  return { diffs, matches: diffs.length === 0, traced };
}

export function run(mode) {
  const rows = RELEASES.map((r, i) => {
    const p = publish(r, mode, i);
    return { r, p, c: check(p), left: mode === 'fixed' ? diff(laptopTarball(r), p.files) : [] };
  });
  const n = (f) => rows.filter(f).length;
  return { rows, total: rows.length, matches: n((x) => x.c.matches), traced: n((x) => x.c.traced), signed: n((x) => x.p.signed) };
}

const MUTED = 'dk-fs-12 dk-muted';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const lines = (ds) => ds.flatMap((d) => [...d.extra.map((l) => `+ ${l}`), ...d.missing.map((l) => `- ${l}`)].map((l) => `<br><code class="dk-break">${d.file} ${esc(l)}</code>`)).join('');

function item({ r, p, c, left }, fixed) {
  const head = fixed
    ? `<strong>${p.version}</strong>, built by release.yml run ${p.provenance.run} from ${p.tag}:`
    : `<strong>${p.version}</strong>, from ${r.by}'s laptop (${r.note}):`;
  const verdict = status(c.matches ? `matches a build of ${p.tag}` : `differs from a build of ${p.tag}`, c.matches ? 'ok' : 'bad');
  const detail = fixed
    ? `Provenance: commit ${p.provenance.commit}, run ${p.provenance.run}, tarball ${p.provenance.digest}. Tag pushed by ${r.by}, job approved by ${p.approvedBy}.`
    : 'Provenance: none. Registry signature: valid.';
  const extra = fixed
    ? (left.length ? `<br><span class="${MUTED}">${r.by}'s laptop build would have differed:</span>${lines(left)}` : '')
    : lines(c.diffs);
  return `<li class="dk-p-8-0 dk-border-t dk-break">${head} ${verdict}<br><span class="${MUTED}">${detail}</span>${extra}</li>`;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">Four releases of the component library @acme/ui. ${fixed
      ? 'Pushing a tag starts release.yml, the package\'s trusted publisher. It checks out the tagged commit, builds it, waits for a second person to approve, and publishes. npm adds provenance.'
      : 'Whoever releases runs the build on their laptop, then npm publish, which packs the folder as it is on disk.'} Each result compares the package with a fresh build of its git tag.</p>
    <div class="dk-mt-8">${btn('Publish the four releases', 'data-run')}</div>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15">
      <p role="status" data-status class="dk-m-0"></p>
      <div data-detail></div>
    </div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = run(mode);
    const of = (n, one, many) => `${n} of ${r.total} versions ${n === 1 ? one : many}`;
    vp.querySelector('[data-status]').innerHTML = status(`${of(r.matches, 'matches a build of its tag', 'match a build of their tag')}, and ${of(r.traced, 'names the commit and run that built it', 'name the commit and run that built them')}.`, fixed ? 'ok' : 'bad')
      + ` npm audit signatures passes all ${r.signed}: the registry signs whatever it receives.`;
    vp.querySelector('[data-detail]').innerHTML = `
      <ul class="dk-list-none dk-m-t8 dk-p-0">${r.rows.map((x) => item(x, fixed)).join('')}</ul>
      <p class="dk-m-t8 ${MUTED}">${fixed ? 'A + line is in the laptop build and not in the package' : 'A + line is in the package and not in a build of the tag'}; a - line is the other way round.</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
