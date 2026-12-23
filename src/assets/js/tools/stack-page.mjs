import { h, fill, run, size } from './shared.mjs';

const root = document.querySelector('[data-tool="stack"]');
const $ = (s) => root.querySelector(s);
const out = $('[data-out]');
const trace = $('[data-trace]');
const status = $('[data-status]');
const maps = new Map();
const nf = new Intl.NumberFormat('en-GB');

const say = (text, bad) => {
  status.textContent = text;
  status.classList.toggle('tool-status--bad', Boolean(bad));
};

function listMaps() {
  fill($('[data-maps]'), [...maps.values()].map((f) => h('li', {}, h('span', { class: 'tool-break' }, f.name), ` (${size(f.size)})`)));
  $('[data-clear]').hidden = !maps.size;
}

function add(files) {
  for (const f of files) maps.set(f.name, f);
  listMaps();
  say(`${nf.format(maps.size)} ${maps.size === 1 ? 'map' : 'maps'} ready.`);
}

function code(lines, line, column) {
  return h('pre', { class: 'tool-code tool-code--source', tabindex: 0 }, lines.map((l) => [
    h(l.n === line ? 'mark' : 'span', { class: 'tool-src' }, h('span', { class: 'tool-src__n', 'aria-hidden': 'true' }, String(l.n).padStart(4)), ' ', l.text),
    l.n === line ? h('span', { class: 'tool-src tool-src__caret', 'aria-hidden': 'true' }, `${' '.repeat(5 + column)}^`) : null,
  ]));
}

function frame(f) {
  if (f.native) return h('li', { class: 'tool-frame tool-frame--native' }, h('p', { class: 'tool-note' }, h('code', {}, f.raw), ': no file position, nothing to decode.'));
  const o = f.original;
  const where = `${f.file}:${f.line}:${f.column}${f.fn ? `, in ${f.fn}` : ''}`;
  if (!o) {
    return h('li', { class: 'tool-frame tool-frame--miss' },
      h('p', { class: 'tool-frame__at' }, h('code', {}, where)),
      h('p', { class: 'tool-note' }, f.reason === 'no-map' ? 'No map for this file.' : `The map ${f.map} has no mapping at this position.`));
  }
  return h('li', { class: 'tool-frame' },
    h('p', { class: 'tool-frame__at' }, h('code', {}, `${o.source}:${o.line}:${o.column + 1}`)),
    h('p', { class: 'tool-note' }, `From ${where}.`, o.name ? [' Name at this spot: ', h('code', {}, o.name), '.'] : ''),
    o.context ? code(o.context, o.line, o.column) : h('p', { class: 'tool-note' }, 'The map has no source text for this file (no sourcesContent).'));
}

async function decode() {
  if (!trace.value.trim()) return say('Paste a stack trace first.', true);
  say(`Decoding with ${nf.format(maps.size)} ${maps.size === 1 ? 'map' : 'maps'}…`);
  try {
    const r = await run('stack', { trace: trace.value, maps: [...maps.values()] });
    const real = r.frames.filter((f) => !f.native);
    const done = real.filter((f) => f.original).length;
    fill(out,
      r.message ? h('pre', { class: 'tool-code' }, r.message) : null,
      r.missing.length ? h('p', { class: 'tool-note' }, `No map for ${r.missing.join(', ')}. Add ${r.missing.length === 1 ? 'its' : 'their'} .map ${r.missing.length === 1 ? 'file' : 'files'} to decode those frames.`) : null,
      r.unused.length ? h('p', { class: 'tool-note' }, `Not used by any frame: ${r.unused.join(', ')}. Check the map is from the same build as the trace.`) : null,
      h('ol', { class: 'tool-frames' }, r.frames.map(frame)));
    out.hidden = false;
    say(`Decoded ${nf.format(done)} of ${nf.format(real.length)} ${real.length === 1 ? 'frame' : 'frames'}.`);
  } catch (e) {
    out.hidden = true;
    say(`Could not decode: ${e.message}`, true);
  }
}

const zone = $('[data-drop]');
$('[data-file]').addEventListener('change', (e) => add(e.target.files));
zone.addEventListener('dragover', (e) => {
  e.preventDefault();
  zone.classList.add('is-over');
});
zone.addEventListener('dragleave', () => zone.classList.remove('is-over'));
zone.addEventListener('drop', (e) => {
  e.preventDefault();
  zone.classList.remove('is-over');
  add(e.dataTransfer.files);
});
for (const type of ['dragover', 'drop']) window.addEventListener(type, (e) => e.preventDefault());
$('[data-clear]').addEventListener('click', () => {
  maps.clear();
  listMaps();
  say('Maps removed.');
});
$('[data-decode]').addEventListener('click', decode);
$('[data-sample]').addEventListener('click', async (e) => {
  const b = e.currentTarget;
  trace.value = await (await fetch(b.dataset.traceUrl)).text();
  const blob = await (await fetch(b.dataset.mapUrl)).blob();
  maps.clear();
  add([new File([blob], b.dataset.mapUrl.split('/').pop())]);
  decode();
});
