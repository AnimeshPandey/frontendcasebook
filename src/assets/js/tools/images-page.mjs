import { h, fill, caseMap, caseLine } from './shared.mjs';
import { build, parseSlot } from './images.mjs';

const root = document.querySelector('[data-tool="images"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const nf = new Intl.NumberFormat('en-GB');
const plural = (n, one, many) => `${nf.format(n)} ${n === 1 ? one : many}`;
const px = (n) => `${nf.format(n)} px`;
const rulesBox = $('[data-rules]');
const MAX_RULES = 6;
let seq = 0;
let html = '';

function rule(min, slot) {
  const id = `img-r${seq++}`;
  const first = min === null;
  return h('li', { class: 'img-rule', 'data-rule': true },
    h('div', { class: 'tool-field' },
      h('label', { for: `${id}-min` }, first ? 'From any screen width' : 'From a screen width of (px)'),
      first ? h('input', { id: `${id}-min`, type: 'text', value: 'Any', readonly: true, 'data-min': '' })
        : h('input', { id: `${id}-min`, type: 'number', inputmode: 'numeric', min: '1', step: '1', value: String(min), 'data-min': '' })),
    h('div', { class: 'tool-field' },
      h('label', { for: `${id}-slot` }, 'The image is this wide'),
      h('input', { id: `${id}-slot`, type: 'text', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', value: slot, 'aria-describedby': 'img-slot-note', 'data-slot': '' })),
    first ? null : h('button', { type: 'button', class: 'btn btn--ghost', 'data-remove': '', 'aria-label': `Remove the breakpoint at ${min} px` }, 'Remove'));
}

function readRules() {
  return [...rulesBox.querySelectorAll('[data-rule]')].map((li) => {
    const minEl = li.querySelector('[data-min]');
    const fixed = minEl.readOnly;
    const min = fixed ? null : Number(minEl.value);
    if (!fixed && !(Number.isInteger(min) && min > 0)) throw new Error('Each breakpoint needs a screen width in whole pixels.');
    return { min, slot: parseSlot(li.querySelector('[data-slot]').value) };
  });
}

const COPY = {
  'no-default': (w) => ({ title: 'No width for the smallest screens', why: `Below ${px(w.below)} no breakpoint matches, so the browser assumes the image is as wide as the screen.`, fix: 'Add a width for any screen width, even if it is 100vw.' }),
  'too-small': (w) => ({ title: 'Your largest file is too small for the sharpest screens', why: `At ${px(w.at.viewport)} the image needs ${px(w.at.need)}, and your largest file is ${px(w.source)}, so it will look soft there.`, fix: 'Export a larger original, or serve a lower density.' }),
  'wider-than-screen': (w) => ({ title: 'The image is wider than the screen', why: `At ${px(w.at.viewport)} the image would be ${px(w.at.slot)} wide, so the page scrolls sideways unless the CSS shrinks it.`, fix: 'Cap it, for example with min(100vw - 32px, 560px), and keep max-width: 100% in the CSS.' }),
};

function warning(w) {
  const c = COPY[w.id](w);
  return h('li', { class: 'tool-finding' }, h('h3', { class: 'tool-finding__title' }, c.title), h('p', { class: 'tool-note' }, c.why), h('p', { class: 'tool-note' }, h('b', {}, 'Fix: '), c.fix), caseLine(cases, w.id));
}

function draw() {
  const status = $('[data-status]');
  let r;
  const lcp = $('[data-lcp]').checked;
  $('[data-auto]').disabled = lcp;
  try {
    const width = Number($('[data-width]').value);
    const height = Number($('[data-height]').value);
    if (!(width > 0 && height > 0)) throw new Error('Give the width and height of your largest file in pixels.');
    const dpr = Number(root.querySelector('[name="dpr"]:checked').value);
    r = build({ pattern: $('[data-pattern]').value.trim(), ext: $('[data-ext]').value, formats: [...root.querySelectorAll('[data-format]:checked')].map((c) => c.value), width: Math.round(width), height: Math.round(height), alt: $('[data-alt]').value, lcp, dpr, auto: $('[data-auto]').checked, rules: readRules() });
    html = r.html;
    $('[data-html]').textContent = r.html;
    fill($('[data-facts]'),
      h('dt', {}, 'Files to make'), h('dd', {}, `${plural(r.files, 'file', 'files')}: ${r.widths.map((w) => nf.format(w)).join(', ')} px wide`),
      h('dt', {}, 'Loading'), h('dd', {}, lcp ? 'Fetched early, at high priority, never lazy' : 'Lazy: fetched when it nears the screen'));
    fill($('[data-notes]'), caseLine(cases, 'dimensions'), caseLine(cases, lcp ? 'lcp' : 'lazy'));
    fill($('[data-warnings]'), r.warnings.map(warning));
    $('[data-warn-section]').hidden = !r.warnings.length;
    const dens = Array.from({ length: dpr }, (_, i) => i + 1);
    fill($('[data-needs]'), h('div', { class: 'tool-table-wrap', role: 'region', tabindex: '0', 'aria-labelledby': 'img-needs' },
      h('table', { class: 'tool-table' },
        h('caption', { class: 'tool-note' }, 'For each screen width: how wide the image shows, the pixels each density needs, and the smallest file that covers them.'),
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Screen'), h('th', { scope: 'col', class: 'tool-num' }, 'Image'), dens.map((d) => h('th', { scope: 'col', class: 'tool-num' }, `${d}x needs, gets`)))),
        h('tbody', {}, r.rows.map((row) => h('tr', {}, h('th', { scope: 'row' }, px(row.viewport)), h('td', { class: 'tool-num' }, px(row.slot)),
          row.need.map((n, i) => h('td', { class: 'tool-num' }, `${nf.format(n)}, ${row.pick[i] == null ? '–' : nf.format(row.pick[i])}${row.pick[i] != null && row.pick[i] < n ? ' (soft)' : ''}`))))))));
    $('[data-out]').hidden = false;
    status.classList.remove('tool-status--bad');
    status.textContent = `${plural(r.widths.length, 'width', 'widths')}, ${r.warnings.length ? plural(r.warnings.length, 'thing', 'things') + ' to check' : 'nothing to check'}.`;
  } catch (e) {
    status.classList.add('tool-status--bad');
    status.textContent = e.message;
  }
}

fill(rulesBox, rule(null, '100vw - 32px'), rule(768, '50vw - 24px'), rule(1200, '560px'));
$('[data-add]').addEventListener('click', () => {
  const n = rulesBox.children.length;
  if (n >= MAX_RULES) {
    $('[data-status]').textContent = `Up to ${MAX_RULES} widths. Remove one first.`;
    return;
  }
  const mins = [...rulesBox.querySelectorAll('[data-min]')].map((i) => Number(i.value)).filter((v) => v > 0);
  const li = rule(Math.max(480, ...mins) + 320, '33vw');
  rulesBox.append(li);
  li.querySelector('input[type="number"]').focus();
  draw();
});
rulesBox.addEventListener('click', (e) => {
  const b = e.target.closest('[data-remove]');
  if (!b) return;
  const li = b.closest('[data-rule]');
  (li.previousElementSibling || li.nextElementSibling)?.querySelector('[data-slot]')?.focus();
  li.remove();
  draw();
});
$('[data-form]').addEventListener('input', draw);
$('[data-form]').addEventListener('change', draw);
$('[data-form]').addEventListener('submit', (e) => e.preventDefault());
$('[data-copy]').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(html);
    $('[data-copied]').textContent = 'Copied the markup.';
  } catch {
    $('[data-copied]').textContent = 'Could not copy. Select the markup and copy it by hand.';
  }
});
draw();
