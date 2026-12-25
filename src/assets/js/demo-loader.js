/**
 * demo-loader.js — ES module
 * Reads data-demo-slug from .case-demo, dynamically imports the demo module.
 * Keeps case-layout.njk unchanged as new demos are added.
 */

// A long listing would push the runner off a phone screen, so the runner goes first.
function runnerFirst(root) {
  const vp = root.querySelector('.case-demo__viewport');
  const pre = vp && vp.firstElementChild;
  if (!pre || pre.tagName !== 'PRE') return;
  const run = [...vp.children].find((e) => e !== pre && e.querySelector('button, input, select, textarea'));
  if (run) vp.insertBefore(run, pre);
}

// Status colours also get a mark, so colour is never the only signal.
const ROLES = [['--casebook-ok', 'ok'], ['--casebook-critical', 'bad'], ['--casebook-warn', 'warn']];
const SKIP = 'button, a, input, select, textarea, label, pre, code, svg, [data-no-mark]';
const PICK = ['--casebook-ok', '--casebook-critical', '--casebook-warn'].map((v) => `.case-demo__viewport [style*="${v}"]`).join(', ') + ', [data-mark], .dk-ok, .dk-bad, .dk-warn';
function markStates(root) {
  let t;
  const scan = () => {
    const probe = document.body.appendChild(document.createElement('i'));
    const role = {};
    for (const [v, r] of ROLES) { probe.style.color = `var(${v})`; role[getComputedStyle(probe).color] = r; }
    probe.remove();
    for (const el of root.querySelectorAll(PICK)) {
      const c = getComputedStyle(el).color;
      const r = role[c] && el.parentElement && getComputedStyle(el.parentElement).color !== c && !el.closest(SKIP)
        && /\S/.test(el.textContent) && !/[✓✗⚠✔✘✕×●○]/.test(el.textContent) ? role[c] : '';
      if (r) el.dataset.mark = r; else if (el.dataset.mark) delete el.dataset.mark;
    }
  };
  const later = () => { clearTimeout(t); t = setTimeout(scan, 120); };
  new MutationObserver(later).observe(root, { childList: true, subtree: true, characterData: true, attributeFilter: ['style', 'class', 'hidden'] });
  document.addEventListener('themechange', later);
  later();
}

// One cached sheet for every page with a demo; the demo waits for it so it never shows unstyled.
const KIT = new URL('../css/demo-kit.css?v=__AP_BUILD_ID__', import.meta.url).href;
let kit;
function kitSheet() {
  return kit ||= new Promise((done) => {
    let l = document.querySelector('link[href*="/assets/css/demo-kit.css"]');
    if (l?.sheet) return done();
    if (!l) document.head.append(l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: KIT }));
    l.addEventListener('load', done, { once: true });
    l.addEventListener('error', done, { once: true });
    setTimeout(done, 4000);
  });
}

export function load(root) {
  if (root.dataset.loaded) return;
  root.dataset.loaded = '1';
  const slug = root.dataset.demoSlug;
  const interactive = root.querySelector('.case-demo__interactive');

  return Promise.all([import(`./demos/${slug}.js`), kitSheet()])
    .then(([m]) => {
      if (typeof m.initDemo === 'function') {
        if (interactive) interactive.removeAttribute('hidden');
        return Promise.resolve(m.initDemo(root, root.dataset)).then(() => { runnerFirst(root); markStates(root); });
      }
    })
    .catch(err => {
      console.warn('[Casebook] Demo failed to load:', slug, err);
    });
}

const first = document.querySelector('.case-demo[data-demo-slug]');
if (first) load(first);
