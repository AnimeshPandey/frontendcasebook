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
        return Promise.resolve(m.initDemo(root, root.dataset)).then(() => runnerFirst(root));
      }
    })
    .catch(err => {
      console.warn('[Casebook] Demo failed to load:', slug, err);
    });
}

const first = document.querySelector('.case-demo[data-demo-slug]');
if (first) load(first);
