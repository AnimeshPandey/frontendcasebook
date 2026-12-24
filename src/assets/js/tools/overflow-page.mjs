import { h, fill, caseMap, caseLine, sandbox } from './shared.mjs';
import { probe, explainOverflow } from './overflow.mjs';
import { bookmarklet, detective, WHY } from './overflow-detective.mjs';

const root = document.querySelector('[data-tool="overflow"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const status = $('[data-status]');
const WIDTHS = [320, 375, 768];
const code = (t) => h('code', { class: 'tool-break' }, t);
// Functions, so each culprit gets its own <code> nodes.
const COPY = {
  word: () => ['A long word, URL or token with no place to break.'],
  flex: () => ['A flex item that will not shrink below its content: flex items start at ', code('min-width: auto'), '.'],
  grid: () => ['A grid item whose column grows to fit it: a bare ', code('1fr'), ' or ', code('auto'), ' track has an automatic minimum.'],
  media: () => ['An image, video or SVG wider than its container, with no ', code('max-width'), '.'],
  nowrap: () => [code('white-space: nowrap'), ' keeps the text on one line, however long it is.'],
  positioned: () => ['Positioned with ', code('absolute'), ' or ', code('fixed'), ' so that it reaches past the edge.'],
  moved: () => ['Moved past the edge by a transform or a negative margin.'],
  wide: () => ['Wider than its container: a fixed width or min-width, or ', code('100vw'), ', which includes the scrollbar.'],
  unknown: () => ['It reaches past the edge, and the finder could not tell why. Inspect it in DevTools.'],
  pushed: () => ['Pushed past the edge by the element before it. Fix that one first.'],
};
const FIX = {
  word: () => ['Add ', code('overflow-wrap: anywhere'), ' so it can break where it has to.'],
  flex: () => ['Give it ', code('min-width: 0'), ', then let the text inside wrap or truncate.'],
  grid: () => ['Size the track ', code('minmax(0, 1fr)'), ' and let the content wrap.'],
  media: () => ['Add ', code('max-width: 100%; height: auto'), '.'],
  nowrap: () => ['Let it wrap, or truncate it with ', code('overflow: hidden; text-overflow: ellipsis'), ' and keep the full text readable on hover and focus.'],
  positioned: () => ['Check its ', code('left'), ', ', code('right'), ' and width against a 320-pixel screen.'],
  moved: () => ['Keep the transform or margin inside the container, or clip the container on purpose.'],
  wide: () => ['Use ', code('max-width: 100%'), ', a percentage or ', code('min()'), ' instead of a fixed width.'],
};
const nf = new Intl.NumberFormat('en-GB');
const px = (n) => `${nf.format(n)} ${n === 1 ? 'pixel' : 'pixels'}`;

function culprit(n) {
  return h('li', { class: 'tool-finding' },
    h('h3', { class: 'tool-finding__title' }, code(n.label)),
    h('p', { class: 'tool-note' }, n.spill ? 'Its text reaches ' : 'It reaches ', px(n.past), ' past the edge. In ', code(n.path), '.'),
    h('ul', { class: 'tool-why' }, n.causes.map((c) => h('li', {}, COPY[c](), FIX[c] ? [' ', ...FIX[c]()] : null))),
    n.causes[0] === 'pushed' ? null : caseLine(cases, n.causes.find((c) => cases[c]) || n.causes[0]));
}

function section(w, r) {
  const id = `overflow-${w}`;
  const lead = r.scroll ? `The page scrolls sideways by ${px(r.scroll)}.` : 'The page does not scroll sideways.';
  return h('section', { class: 'tool-section', 'aria-labelledby': id },
    h('h2', { class: 'tool-section__title', id }, `At ${w} pixels wide`),
    h('p', {}, lead, r.culprits.length ? ` ${nf.format(r.culprits.length)} ${r.culprits.length === 1 ? 'element reaches' : 'elements reach'} past the edge.` : ''),
    r.culprits.length ? h('ol', { class: 'tool-findings' }, r.culprits.slice(0, 50).map(culprit)) : null,
    r.culprits.length > 50 ? h('p', { class: 'tool-note' }, `Showing the 50 that reach furthest of ${nf.format(r.culprits.length)}.`) : null,
    r.cut.length
      ? [
          h('h3', { class: 'tool-section__sub' }, 'Text cut off with no ellipsis'),
          h('p', { class: 'tool-note' }, code('overflow: hidden'), ' hides the rest with no sign that there is more. Add ', code('text-overflow: ellipsis'), ' and keep the full text readable, or let it wrap.'),
          h('ul', { class: 'tool-reqs' }, r.cut.slice(0, 50).map((c) => h('li', { class: 'tool-req' }, h('p', { class: 'tool-req__line' }, code(c.label), ` hides ${px(c.hidden)}.`)))),
          caseLine(cases, 'cut'),
        ]
      : null);
}

async function go() {
  const html = $('[data-html]').value;
  const css = $('[data-css]').value;
  if (!html.trim()) {
    status.textContent = 'Paste some HTML first.';
    $('[data-html]').focus();
    return;
  }
  status.textContent = 'Rendering at three widths in the sandbox…';
  const runs = WIDTHS.map((w) => ({ w, ...sandbox({ html, css, probe, width: w, height: 640, title: `Preview at ${w} pixels wide` }) }));
  fill($('[data-preview]'), runs.map((r) => h('figure', { class: 'tool-preview-fig' }, r.frame, h('figcaption', { class: 'tool-note' }, `${r.w} pixels`))));
  $('[data-out]').hidden = false;
  try {
    const results = await Promise.all(runs.map((r) => r.done.then(explainOverflow)));
    fill($('[data-results]'), results.map((r, i) => section(WIDTHS[i], r)));
    const bad = results.filter((r) => r.scroll || r.culprits.length || r.cut.length);
    status.textContent = bad.length ? `Found overflow at ${bad.length} of 3 widths.` : 'No overflow at 320, 375 or 768 pixels.';
  } catch (e) {
    fill($('[data-results]'));
    status.textContent = `Could not check it: ${e.message}`;
  }
}

$('[data-go]').addEventListener('click', go);
$('[data-sample]').addEventListener('click', async (e) => {
  const [html, css] = await Promise.all([e.currentTarget.dataset.htmlUrl, e.currentTarget.dataset.cssUrl].map((u) => fetch(u).then((r) => r.text())));
  $('[data-html]').value = html;
  $('[data-css]').value = css;
  go();
});

const mark = document.querySelector('[data-bookmarklet]');
const markSay = document.querySelector('[data-bookmarklet-status]');
mark.href = bookmarklet();
mark.addEventListener('click', (e) => {
  e.preventDefault();
  detective(probe, explainOverflow, WHY);
});
document.querySelector('[data-copy-bookmarklet]').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(mark.href);
    markSay.textContent = 'Copied. Paste it as a bookmark\'s address.';
  } catch {
    markSay.textContent = 'Could not copy. Drag the link to your bookmarks instead.';
  }
});
