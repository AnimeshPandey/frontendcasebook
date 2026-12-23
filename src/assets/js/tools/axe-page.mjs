import { h, fill, intake, run, caseMap, caseLine } from './shared.mjs';

const root = document.querySelector('[data-tool="axe"]');
const out = root.querySelector('[data-out]');
const cases = caseMap(root);
const plural = (n, one, many) => `${new Intl.NumberFormat('en-GB').format(n)} ${n === 1 ? one : many}`;

function nodes(list, multiPage) {
  return h('ol', { class: 'tool-nodes', role: 'list' }, list.map((n) => h('li', { class: 'tool-node' },
    multiPage && n.url && h('p', { class: 'tool-note tool-break' }, n.url),
    h('p', { class: 'tool-node__target' }, h('code', {}, n.target)),
    h('pre', { class: 'tool-code' }, h('code', {}, n.html)),
    n.summary && h('p', { class: 'tool-node__summary' }, n.summary))));
}

function component(c, multiPage) {
  const more = h('details', { class: 'tool-more' }, h('summary', {}, h('code', {}, c.shape), ` ${plural(c.nodes.length, 'element', 'elements')}`));
  // Large results stay fast: a group's elements are drawn the first time it opens.
  more.addEventListener('toggle', () => more.open && more.children.length === 1 && more.append(nodes(c.nodes, multiPage)));
  return more;
}

function rule(r, multiPage) {
  const tags = [r.impact && `Impact: ${r.impact}`, plural(r.count, 'element', 'elements'), multiPage && plural(r.urls.length, 'page', 'pages'), ...r.wcag.map((t) => t.toUpperCase())].filter(Boolean);
  return h('li', { class: 'tool-finding' },
    h('h3', { class: 'tool-finding__title' }, r.help || r.id),
    h('ul', { class: 'tool-tags', role: 'list' }, tags.map((t) => h('li', {}, t))),
    caseLine(cases, r.id),
    h('p', { class: 'tool-note' }, r.description, r.helpUrl && [' ', h('a', { href: r.helpUrl, rel: 'noopener noreferrer' }, 'axe docs for ', h('code', {}, r.id))]),
    h('div', { class: 'tool-groups' }, r.components.map((c) => component(c, multiPage))));
}

function section(id, title, note, list, multiPage) {
  return h('section', { class: 'tool-section', 'aria-labelledby': id },
    h('h2', { id, class: 'tool-section__title' }, title, ' ', h('span', { class: 'tool-section__score' }, String(list.length))),
    h('p', { class: 'tool-note' }, list.length ? note : 'None.'),
    list.length && h('ol', { class: 'tool-findings', role: 'list' }, list.map((r) => rule(r, multiPage))));
}

function render(r) {
  const multiPage = r.pages.length > 1;
  fill(out,
    h('dl', { class: 'tool-facts tool-facts--summary' },
      h('dt', {}, r.pages.length > 1 ? 'Pages' : 'Page'), h('dd', { class: 'tool-break' }, r.pages.length > 1 ? `${r.pages.length} pages` : r.pages[0] || 'not given'),
      r.engine && [h('dt', {}, 'Engine'), h('dd', {}, r.engine)]),
    section('axe-violations', 'Violations', 'Most severe first, then by how many elements fail. Elements with the same markup are grouped as one component.', r.violations, multiPage),
    section('axe-review', 'Needs review', 'axe could not decide these. Check each one by hand.', r.review, multiPage));
  out.hidden = false;
  const count = r.violations.reduce((n, x) => n + x.count, 0);
  const where = multiPage ? ` across ${plural(r.pages.length, 'page', 'pages')}` : '';
  if (!r.violations.length) return `Read the results: no rule failed${where}.${r.review.length ? ` ${plural(r.review.length, 'rule needs', 'rules need')} review.` : ''}`;
  return `Read the results: ${plural(r.violations.length, 'rule', 'rules')} failed on ${plural(count, 'element', 'elements')}${where}.`;
}

intake(root, async (input) => render(await run('axe', input)));
