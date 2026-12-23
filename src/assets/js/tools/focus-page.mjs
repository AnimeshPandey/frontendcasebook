import { h, fill, caseMap, caseLine, sandbox } from './shared.mjs';
import { probe, tabOrder, explainFocus, ORDER } from './focus.mjs';

const root = document.querySelector('[data-tool="focus"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const status = $('[data-status]');
const code = (t) => h('code', { class: 'tool-break' }, t);
const src = (href, text) => h('a', { href }, text);
const nf = new Intl.NumberFormat('en-GB');
const plural = (n, one, many) => `${nf.format(n)} ${n === 1 ? one : many}`;

const SPEC = {
  nav: 'https://html.spec.whatwg.org/multipage/interaction.html#sequential-navigation-search-algorithm',
  tabindex: 'https://html.spec.whatwg.org/multipage/interaction.html#the-tabindex-attribute',
  focusable: 'https://html.spec.whatwg.org/multipage/interaction.html#focusable-area',
  order: 'https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html',
  f44: 'https://www.w3.org/WAI/WCAG22/Techniques/failures/F44',
  c27: 'https://www.w3.org/WAI/WCAG22/Techniques/css/C27',
  visible: 'https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html',
  mdnTab: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/tabindex',
  hidden: 'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-hidden',
  keyboard: 'https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html',
  scrollers: 'https://developer.chrome.com/blog/keyboard-focusable-scrollers',
};

const COPY = {
  positive: {
    title: 'Positive tabindex',
    what: 'Every element with a tabindex above 0 is visited first, in number order, before anything else on the page. Whatever comes next in the page then waits until all of them are done.',
    fix: () => ['Use ', code('tabindex="0"'), ' or none, and put the elements in the order they should be reached.'],
    sources: () => [src(SPEC.tabindex, 'HTML: the tabindex attribute'), src(SPEC.f44, 'WCAG failure F44'), src(SPEC.mdnTab, 'MDN: tabindex')],
  },
  jump: {
    title: 'Focus moves against the reading order',
    what: 'Focus goes back up the page, or back along a line, while the text reads forwards. The layout has moved things, with flex or grid order, reverse directions or positioning, and the keyboard still follows the source.',
    fix: () => ['Change the source order to match what people see, rather than moving things with ', code('order'), ', ', code('row-reverse'), ' or ', code('column-reverse'), '.'],
    how: 'How it decides: two stops in a row whose boxes share at least half their height are on one line, and the second should not sit to the left (to the right, in right-to-left text). Otherwise the second should not sit wholly above the first, unless it is also to the right, which reads as a new column.',
    sources: () => [src(SPEC.order, 'WCAG 2.2, 2.4.3 Focus Order'), src(SPEC.c27, 'WCAG technique C27')],
  },
  'hidden-focus': {
    title: 'Focus lands on something nobody can see',
    what: 'These are in the Tab order but, even with their focus styles applied, are smaller than 2 pixels, transparent, outside the page or clipped away. A keyboard user presses Tab and the focus seems to vanish.',
    fix: () => ['Show it when it has focus, as a skip link does, or let a visible neighbour draw the focus ring, as in ', code('input:focus-visible + .track'), '. If it should not be reached, remove it from the order.'],
    sources: () => [src(SPEC.visible, 'WCAG 2.2, 2.4.7 Focus Visible'), src(SPEC.order, 'WCAG 2.2, 2.4.3 Focus Order')],
  },
  'aria-hidden': {
    title: 'Focusable inside aria-hidden',
    what: 'aria-hidden removes these from what a screen reader hears, but Tab still reaches them. The user lands on something with no name and no role.',
    fix: () => ['Use ', code('inert'), ' to remove the whole region from both, or take ', code('aria-hidden'), ' off.'],
    sources: () => [src(SPEC.hidden, 'MDN: aria-hidden')],
  },
  scroller: {
    title: 'Scroll containers reached only in some browsers',
    what: 'These scroll and have nothing focusable inside, so the only way to scroll them from the keyboard is to focus the box itself. Chrome (from version 132) and Firefox put such a box in the Tab order; Safari does not, so its content is out of reach there.',
    fix: () => ['Add ', code('tabindex="0"'), ', a role such as ', code('region'), ' and a name, so every browser reaches it and says what it is.'],
    sources: () => [src(SPEC.focusable, 'HTML: focusable areas include scrollable regions'), src(SPEC.scrollers, 'Chrome: keyboard-focusable scrollers'), src(SPEC.keyboard, 'WCAG 2.2, 2.1.1 Keyboard')],
  },
  'scroller-shut': {
    title: 'Scroll containers shut out with tabindex="-1"',
    what: 'These scroll, hold nothing focusable, and have tabindex="-1", which takes them out of the Tab order in every browser. Their hidden part cannot be reached from the keyboard.',
    fix: () => ['Use ', code('tabindex="0"'), ' with a role and a name, or let the content grow instead of scrolling.'],
    sources: () => [src(SPEC.tabindex, 'HTML: the tabindex attribute'), src(SPEC.keyboard, 'WCAG 2.2, 2.1.1 Keyboard')],
  },
};
const WHY = {
  disabled: 'disabled',
  inert: 'inside inert',
  hidden: 'hidden',
  'display-none': 'display: none',
  visibility: 'visibility: hidden',
  'not-rendered': 'not rendered',
  'closed-details': 'inside a closed details',
  negative: 'tabindex below 0',
  radio: 'another radio in its group is the stop',
  'no-tabindex': 'not focusable',
  other: 'not in the order',
};

const what = (s) => [code(s.label), s.text ? [' "', h('span', { class: 'tool-break' }, s.text), '"'] : null];

function stop(s) {
  const flags = [s.tabindexRaw !== null ? `tabindex ${s.tabindexRaw}` : null, s.scroller ? 'scrolls' : null, s.standIn ? `ring drawn by ${s.standInLabel}` : null].filter(Boolean);
  return h('li', { class: 'tool-req' },
    h('p', { class: 'tool-req__line' }, h('span', { class: 'tool-tag' }, String(s.n)), ' ', ...what(s)),
    flags.length || s.findings.length ? h('p', { class: 'tool-note' }, flags.join(', '), flags.length && s.findings.length ? '. ' : '', s.findings.length ? ['See: ', [...new Set(s.findings)].map((f, k) => [k ? ', ' : '', COPY[f].title.toLowerCase()])] : '') : null);
}

function finding(id, r, facts) {
  const c = COPY[id];
  const byI = new Map(r.stops.map((s) => [s.i, s]));
  const rows = id === 'jump'
    ? r.moves.map((m) => h('li', { class: 'tool-req' }, h('p', { class: 'tool-req__line' }, `Stop ${byI.get(m.from).n} to ${byI.get(m.to).n}: `, ...what(facts[m.from]), m.way === 'up' ? ', then up to ' : `, then back to the ${m.way} to `, ...what(facts[m.to]), '.')))
    : id === 'scroller-shut'
      ? r.found[id].map((i) => h('li', { class: 'tool-req' }, h('p', { class: 'tool-req__line' }, code(facts[i].label))))
      : r.found[id].map((i) => stop(byI.get(i)));
  return h('li', { class: 'tool-finding' },
    h('h3', { class: 'tool-finding__title' }, `${c.title} (${nf.format(rows.length)})`),
    h('p', {}, c.what),
    h('p', {}, ...c.fix()),
    c.how ? h('p', { class: 'tool-note' }, c.how) : null,
    h('ul', { class: 'tool-reqs' }, rows.slice(0, 100)),
    rows.length > 100 ? h('p', { class: 'tool-note' }, `Showing 100 of ${nf.format(rows.length)}.`) : null,
    h('p', { class: 'tool-note' }, 'Rule: ', c.sources().map((s, k) => [k ? '; ' : '', s]), '.'),
    caseLine(cases, id));
}

async function go() {
  const html = $('[data-html]').value;
  const css = $('[data-css]').value;
  if (!html.trim()) {
    status.textContent = 'Paste some HTML first.';
    $('[data-html]').focus();
    return;
  }
  status.textContent = 'Working out the Tab order in the sandbox…';
  const tokens = getComputedStyle(root);
  const colors = { fill: tokens.getPropertyValue('--casebook-accent').trim(), text: tokens.getPropertyValue('--casebook-accent-contrast').trim() };
  const run = sandbox({ html, css, probe, arg: { colors }, width: 640, height: 480, title: 'Preview with each Tab stop numbered', scripts: [`window.__tabOrder = ${tabOrder};`] });
  fill($('[data-preview]'), run.frame);
  $('[data-out]').hidden = false;
  try {
    const cap = await run.done;
    const r = explainFocus(cap);
    const ids = ORDER.filter((id) => r.found[id]);
    fill($('[data-findings]'), ids.length ? h('ol', { class: 'tool-findings' }, ids.map((id) => finding(id, r, cap.facts))) : h('p', {}, 'Nothing to fix: the order follows the page, and every stop can be seen.'));
    fill($('[data-order]'), r.stops.length ? h('ol', { class: 'tool-reqs' }, r.stops.slice(0, 500).map(stop)) : h('p', {}, 'Nothing in what you pasted can be reached with Tab.'), r.stops.length > 500 ? h('p', { class: 'tool-note' }, `Showing 500 of ${nf.format(r.stops.length)}.`) : null);
    fill($('[data-skipped]'), r.skipped.length ? h('ul', { class: 'tool-reqs' }, r.skipped.slice(0, 200).map((s) => h('li', { class: 'tool-req' }, h('p', { class: 'tool-req__line' }, ...what(s), ': ', WHY[s.why] || WHY.other, '.')))) : h('p', {}, 'Nothing left out.'));
    fill($('[data-capped]'), cap.capped ? h('p', { class: 'tool-note' }, `Only the first ${nf.format(cap.facts.length)} elements were read. Paste a smaller part of the page to see the rest.`) : null);
    const total = ids.reduce((n, id) => n + (id === 'jump' ? r.moves.length : r.found[id].length), 0);
    status.textContent = `${plural(r.stops.length, 'Tab stop', 'Tab stops')}. ${total ? `${plural(total, 'problem', 'problems')} found.` : 'No problems found.'}`;
  } catch (e) {
    fill($('[data-findings]'));
    fill($('[data-order]'));
    fill($('[data-skipped]'));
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
