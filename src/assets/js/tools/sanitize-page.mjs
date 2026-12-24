import { h, fill, caseMap, caseLine, size, intake, sandbox } from './shared.mjs';
import { sanitize, serialize } from './sanitize.mjs';

const root = document.querySelector('[data-tool="sanitize"]');
const $ = (s) => root.querySelector(s);
const cases = caseMap(root);
const s = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (items) => [...new Set(items)].slice(0, 6).join(', ') + (new Set(items).size > 6 ? `, and ${new Set(items).size - 6} more` : '');
const SAY = {
  tracker: (x) => `Removed ${s(x.length, 'tracker')}: ${list(x)}. Each one reports the visit to another company, and its script competes with yours for the main thread.`,
  'inline-script': (x) => `Removed ${s(x.length, 'inline script')}. A strict Content Security Policy blocks inline code, so move anything the page needs into a file.`,
  handler: (x) => `Removed ${s(x.length, 'inline event handler')} (${list(x)}). They are inline code too, blocked by the same policy. Attach listeners from a script file instead.`,
  'javascript-url': (x) => `Removed ${s(x.length, 'javascript: URL')} (${list(x)}). A link that runs code does nothing without JavaScript and is blocked by a strict policy. Use a button.`,
  'external-script': (x) => `Removed ${s(x.length, 'other script')}: ${list(x)}. Check what each one did before you ship the page without it.`,
  'viewport-zoom': (x) => `Rewrote the viewport, "${x[0]}", to "width=device-width, initial-scale=1". Blocking zoom stops people with low vision from enlarging the page; Lighthouse fails user-scalable=no and a maximum-scale under 5.`,
  'viewport-missing': () => 'Added a viewport tag. Without one, phones lay the page out as if it were about 980 pixels wide, then shrink it.',
  'no-lang': () => 'The html element has no lang. Screen readers then guess the language and can read the page in the wrong voice. Add lang="en", or the page\'s language.',
  'no-title': () => 'The page has no title. It names the tab, the bookmark and the search result.',
  'no-alt': (x) => `${s(x.length, 'image')} with no alt: ${list(x)}. Say what each one shows, or use alt="" if it is decorative.`,
  'no-label': (x) => `${s(x.length, 'form field')} with no label: ${list(x)}. A placeholder disappears once someone types. Add a visible label.`,
  'google-fonts': (x) => `Fonts load from Google (${s(x.length, 'link')}). That is another connection before text can show, and it gives each visitor's address to Google. Host the font files yourself.`,
};
const FIXED = ['tracker', 'inline-script', 'handler', 'javascript-url', 'external-script', 'viewport-zoom', 'viewport-missing'];
const tree = (n) => {
  if (n.nodeType === 1) return { type: 'element', name: n.localName, attrs: [...n.attributes].map((a) => [a.name, a.value]), children: [...(n.localName === 'template' ? n.content : n).childNodes].map(tree).filter(Boolean) };
  if (n.nodeType === 3) return { type: 'text', data: n.data };
  if (n.nodeType === 8) return { type: 'comment', data: n.data };
  return null;
};
let last = '';
let clean = '';

function run() {
  const doc = new DOMParser().parseFromString(last, 'text/html');
  const t = tree(doc.documentElement);
  const opts = Object.fromEntries([...root.querySelectorAll('[data-opt]')].map((c) => [c.dataset.opt, c.checked]));
  const found = sanitize(t, opts);
  clean = `<!doctype html>\n${serialize(t)}\n`;
  const item = (id) => h('li', {}, SAY[id](found[id]), caseLine(cases, id));
  const done = FIXED.filter((id) => found[id]);
  const left = Object.keys(SAY).filter((id) => found[id] && !FIXED.includes(id));
  fill($('[data-fixed]'), done.length ? h('ul', { class: 'tool-why' }, done.map(item)) : h('p', {}, 'Nothing needed removing.'));
  fill($('[data-left]'), left.length ? h('ul', { class: 'tool-why' }, left.map(item)) : h('p', {}, 'Nothing else found.'));
  $('[data-code]').textContent = clean;
  fill($('[data-preview]'));
  $('[data-out]').hidden = false;
  const count = (ids) => ids.reduce((n, id) => n + found[id].length, 0);
  const need = count(left);
  return `Removed or fixed ${s(count(done), 'thing')}, and ${s(need, 'thing')} ${need === 1 ? 'needs' : 'need'} you. ${size(new Blob([last]).size)} in, ${size(new Blob([clean]).size)} out.`;
}

intake(root, async (input) => {
  last = typeof input === 'string' ? input : await input.text();
  if (!/<[a-z!]/i.test(last)) throw new Error('this does not look like HTML.');
  return run();
});
root.addEventListener('change', (e) => {
  if (e.target.dataset.opt && last) $('[data-status]').textContent = run();
});
root.addEventListener('click', async (e) => {
  if (e.target.closest('[data-copy]')) {
    try {
      await navigator.clipboard.writeText(clean);
      $('[data-copied]').textContent = 'Copied the cleaned HTML.';
    } catch {
      $('[data-copied]').textContent = 'Could not copy. Select the HTML and copy it by hand.';
    }
  } else if (e.target.closest('[data-download]')) {
    const a = h('a', { href: URL.createObjectURL(new Blob([clean], { type: 'text/html' })), download: 'cleaned.html' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } else if (e.target.closest('[data-show]')) {
    const view = sandbox({ html: clean, css: '', probe: '() => true', width: 375, height: 520, title: 'Preview of the cleaned page' });
    view.frame.classList.add('conv-preview');
    view.done.catch(() => {});
    fill($('[data-preview]'), view.frame);
  }
});
