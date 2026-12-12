import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:36px;padding:4px 10px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const PAGES = {
  '/': ['Docs home', 'Start here, then pick a guide.'],
  '/install/': ['Install', 'Run the installer and add the script tag.'],
  '/api/': ['API reference', 'Every function, with examples.'],
};

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const VT = fixed && 'startViewTransition' in document && !PRM;
  let url = '/';
  let title = PAGES['/'][0];
  vp.innerHTML = `
    <style>::view-transition-old(vt-main),::view-transition-new(vt-main){animation-duration:.25s}</style>
    <pre style="margin:0 0 8px;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;overflow:auto;"><code>${fixed ? '/* every page */\n@view-transition { navigation: auto; }' : '// app.js, on every page\nimport { router } from \'./router.js\';\nrouter.on(\'click\', fadeOut, swapHTML, fadeIn);'}</code></pre>
    <nav aria-label="Docs" style="display:flex;gap:6px;flex-wrap:wrap;">${Object.keys(PAGES).map((p) => `<a href="#${p}" data-go="${p}" style="${BTN}display:inline-flex;align-items:center;text-decoration:none;">${PAGES[p][0]}</a>`).join('')}</nav>
    <main data-main style="margin-top:8px;padding:12px;border:1px solid var(--casebook-border);border-radius:8px;min-height:80px;view-transition-name:vt-main;"></main>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const main = $('[data-main]');
  const out = $('[data-out]');
  const render = (p) => { main.innerHTML = `<h3 tabindex="-1" style="margin:0 0 4px;font-size:16px;">${PAGES[p][0]}</h3><p style="margin:0;font-size:13px;">${PAGES[p][1]}</p>`; };
  render('/');

  vp.querySelectorAll('[data-go]').forEach((a) => a.addEventListener('click', async (e) => {
    e.preventDefault();
    const p = a.dataset.go;
    if (fixed) {
      const swap = () => { render(p); url = p; title = PAGES[p][0]; };
      if (VT) await document.startViewTransition(swap).finished; else swap();
      main.querySelector('h3').focus();
      out.innerHTML = `<strong style="color:${OK};">A normal page load.</strong> URL ${url}, title "${title}", focus on the new heading, scroll at the top, Back works. ${VT ? 'The browser cross-faded the two pages.' : 'No transition here (unsupported or reduced motion), and the page still works.'}`;
      return;
    }
    main.style.transition = PRM ? 'none' : 'opacity .2s';
    main.style.opacity = '0';
    setTimeout(() => {
      render(p);
      main.style.opacity = '1';
      out.innerHTML = `<strong style="color:${BAD};">The router swapped the HTML by hand.</strong> URL still ${url}, title still "${title}", focus left on the link you clicked, and Back would leave the docs.`;
    }, PRM ? 0 : 200);
  }));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
