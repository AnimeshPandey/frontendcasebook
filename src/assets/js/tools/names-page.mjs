import { h, fill, caseMap, caseLine, sandbox } from './shared.mjs';
import { probe, explainNames, ORDER } from './names.mjs';

const root = document.querySelector('[data-tool="names"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const status = $('[data-status]');
const code = (t) => h('code', { class: 'tool-break' }, t);
const src = (href, text) => h('a', { href }, text);
const nf = new Intl.NumberFormat('en-GB');
const plural = (n, one, many) => `${nf.format(n)} ${n === 1 ? one : many}`;
const engine = fetch(new URL('../../vendor/accessible-name.js', import.meta.url)).then((r) => {
  if (!r.ok) throw new Error('the name engine did not load');
  return r.text();
});

const SPEC = {
  accname: 'https://www.w3.org/TR/accname-1.2/',
  labelledby: 'https://www.w3.org/TR/accname-1.2/#comp_labelledby',
  aam: 'https://www.w3.org/TR/html-aam-1.0/#accessible-name-computations-by-html-element',
  nrv: 'https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html',
  ntc: 'https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html',
  lin: 'https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html',
  purpose: 'https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html',
  act: 'https://www.w3.org/WAI/standards-guidelines/act/rules/b20e66/',
  labels: 'https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels.html',
  placeholder: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/placeholder#accessibility',
  title: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/title#accessibility_concerns',
  alt: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img#authoring_meaningful_alternate_descriptions',
};

const COPY = {
  'no-name': {
    title: 'Controls with no name',
    what: 'A screen reader announces these by role alone, such as "button" or "link", so nobody can tell what they do.',
    fix: () => ['Put text inside, or add ', code('aria-label'), ', or point ', code('aria-labelledby'), ' at visible text. An icon inside needs its own name, or the control does.'],
    sources: () => [src(SPEC.nrv, 'WCAG 2.2, 4.1.2 Name, Role, Value'), src(SPEC.accname, 'Accessible Name and Description Computation 1.2')],
  },
  'img-no-alt': {
    title: 'Images with no alt attribute',
    what: 'With no alt at all, many screen readers read the file name instead, and the image counts as having no text alternative.',
    fix: () => ['Describe what the image tells the reader in ', code('alt'), '. If it is decoration, write ', code('alt=""'), ' so it is skipped.'],
    sources: () => [src(SPEC.ntc, 'WCAG 2.2, 1.1.1 Non-text Content'), src(SPEC.alt, 'MDN: the img element, alt')],
  },
  'labelledby-missing': {
    title: 'aria-labelledby points at an id that is not there',
    what: 'The name is built only from ids that exist. Missing ones are skipped, so the name is shorter than intended, or empty.',
    fix: () => ['Give the label element that ', code('id'), ', or fix the spelling in ', code('aria-labelledby'), '.'],
    sources: () => [src(SPEC.labelledby, 'Accessible Name 1.2, step 2B')],
  },
  'label-in-name': {
    title: 'The visible label is not in the name',
    what: 'People using voice control say what they see. If the name says something else, "click Send" finds nothing.',
    fix: () => ['Start the name with the visible words, or drop ', code('aria-label'), ' and let the visible text be the name.'],
    sources: () => [src(SPEC.lin, 'WCAG 2.2, 2.5.3 Label in Name')],
  },
  duplicate: {
    title: 'Several controls share one name',
    what: 'Out of context, as in a screen reader\'s list of links or buttons, they sound the same. WCAG 2.4.4 accepts that when the surrounding text tells them apart; 2.4.9, at level AAA, does not.',
    fix: () => ['Add what each one is for, such as "View invoice 41", in visible text or in ', code('aria-label'), ' starting with the visible words.'],
    sources: () => [src(SPEC.purpose, 'WCAG 2.2, 2.4.4 Link Purpose (In Context)'), src(SPEC.act, 'ACT rule: links with identical names'), src(SPEC.labels, 'WCAG 2.2, 2.4.6 Headings and Labels')],
  },
  'placeholder-only': {
    title: 'Named only by placeholder',
    what: 'The placeholder disappears once someone types, often has low contrast, and some screen readers do not announce it. Browsers use it only when nothing else names the field.',
    fix: () => ['Add a ', code('<label>'), ' for the field. Keep the placeholder for an example, if at all.'],
    sources: () => [src(SPEC.aam, 'HTML-AAM: accessible names of input and textarea'), src(SPEC.placeholder, 'MDN: placeholder, accessibility')],
  },
  'title-only': {
    title: 'Named only by title',
    what: 'The title shows as a tooltip on mouse hover only. Keyboard and touch users never see it, so the control has no visible label.',
    fix: () => ['Give it visible text or a ', code('<label>'), '. For an icon button, ', code('aria-label'), ' plus a visible tooltip that also shows on focus.'],
    sources: () => [src(SPEC.title, 'MDN: title, accessibility concerns'), src(SPEC.aam, 'HTML-AAM: title is the last resort')],
  },
};
const FROM = {
  'aria-labelledby': () => ['from ', code('aria-labelledby')],
  'aria-label': () => ['from ', code('aria-label')],
  label: () => ['from its ', code('<label>')],
  alt: () => ['from ', code('alt')],
  value: () => ['from ', code('value')],
  default: () => ['the browser\'s default text'],
  legend: () => ['from its ', code('<legend>')],
  caption: () => ['from its ', code('<caption>')],
  'svg-title': () => ['from its ', code('<title>')],
  title: () => ['from ', code('title')],
  placeholder: () => ['from ', code('placeholder')],
  'aria-placeholder': () => ['from ', code('aria-placeholder')],
  contents: () => ['from its contents'],
  other: () => ['from a rule the inspector does not label'],
};
const KINDS = [['control', 'Controls'], ['focusable', 'Other focusable elements'], ['image', 'Images'], ['landmark', 'Landmarks'], ['heading', 'Headings']];

function item(it) {
  return h('li', { class: 'tool-req' },
    h('p', { class: 'tool-req__line' }, code(it.label), it.role ? [' ', h('span', { class: 'tool-tag' }, it.role)] : null),
    it.path !== it.label ? h('p', { class: 'tool-note' }, 'In ', code(it.path)) : null,
    h('p', { class: 'tool-req__line' }, it.name ? ['"', h('span', { class: 'tool-break' }, it.name), '" ', ...(FROM[it.source] || FROM.other)()] : it.presentational ? 'Decorative: screen readers skip it.' : 'No name.'),
    it.findings.length ? h('p', { class: 'tool-note' }, 'See: ', it.findings.map((f, k) => [k ? ', ' : '', COPY[f].title.toLowerCase()])) : null);
}

function finding(id, r) {
  const c = COPY[id];
  const who = id === 'labelledby-missing'
    ? r.found[id].map((x) => h('li', { class: 'tool-req' }, h('p', { class: 'tool-req__line' }, code(x.label), ' is missing ', x.missing.map((m, k) => [k ? ', ' : '', code(`#${m}`)]), '.')))
    : id === 'duplicate'
      ? r.dupes.map((d) => h('li', { class: 'tool-req' }, h('p', { class: 'tool-req__line' }, `${plural(d.items.length, d.role, `${d.role}s`)} named "`, h('span', { class: 'tool-break' }, d.name), '": ', d.items.map((i, k) => [k ? ', ' : '', code(r.items[i].label)]))))
      : r.found[id].map((i) => item(r.items[i]));
  const n = id === 'duplicate' ? r.dupes.length : r.found[id].length;
  return h('li', { class: 'tool-finding' },
    h('h3', { class: 'tool-finding__title' }, `${c.title} (${nf.format(n)})`),
    h('p', {}, c.what),
    h('p', {}, ...c.fix()),
    h('ul', { class: 'tool-reqs' }, who.slice(0, 100)),
    who.length > 100 ? h('p', { class: 'tool-note' }, `Showing 100 of ${nf.format(who.length)}.`) : null,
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
  status.textContent = 'Working out names in the sandbox…';
  try {
    const run = sandbox({ html, css, probe, width: 640, height: 480, title: 'Preview of your HTML', scripts: [await engine] });
    fill($('[data-preview]'), run.frame);
    $('[data-out]').hidden = false;
    const cap = await run.done;
    const r = explainNames(cap);
    const ids = ORDER.filter((id) => r.found[id]);
    fill($('[data-findings]'), ids.length ? h('ol', { class: 'tool-findings' }, ids.map((id) => finding(id, r))) : h('p', {}, 'Nothing to fix: every control has a name from its own text, label or ARIA.'));
    fill($('[data-list]'), KINDS.map(([k, title]) => {
      const list = r.items.filter((it) => it.kind === k);
      return list.length ? [h('h3', { class: 'tool-section__sub' }, `${title} (${nf.format(list.length)})`), h('ul', { class: 'tool-reqs' }, list.map(item))] : null;
    }), r.items.length ? null : h('p', {}, 'No controls, images, headings or landmarks in what you pasted.'));
    fill($('[data-capped]'), cap.capped ? h('p', { class: 'tool-note' }, `Only the first ${nf.format(r.items.length)} elements were read. Paste a smaller part of the page to see the rest.`) : null);
    const total = ids.reduce((n, id) => n + (id === 'duplicate' ? r.dupes.length : r.found[id].length), 0);
    status.textContent = `${plural(r.items.length, 'element', 'elements')} listed. ${total ? `${plural(total, 'problem', 'problems')} found.` : 'No problems found.'}`;
  } catch (e) {
    fill($('[data-findings]'));
    fill($('[data-list]'));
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
