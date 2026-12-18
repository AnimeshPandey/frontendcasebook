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

export function load(root) {
  if (root.dataset.loaded) return;
  root.dataset.loaded = '1';
  const slug = root.dataset.demoSlug;
  const interactive = root.querySelector('.case-demo__interactive');

  return import(`./demos/${slug}.js`)
    .then(m => {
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
