import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const GREEN = 'rgb(46, 125, 79)';
const LIBRARY = [
  ['.ds-chip', 'Single class, loaded later'],
  ['.ds-chip.is-active', 'Two classes'],
  ['.ds-toolbar .ds-chip', 'Descendant'],
  ['button.ds-chip', 'Element plus class'],
  ['.ds-chip:not(.x)', 'Class plus :not()'],
  ['.ds-toolbar > .ds-chip.is-active', 'Three classes'],
];
function setup(vp, mode) {
  const layered = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">Six chips from a design system library, each restyled by the app with one class. The library's stylesheet loads after the app's on this route. ${layered ? 'Both are in layers: <code>@layer library, app;</code>' : 'Neither uses layers.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Load both stylesheets</button>
    <div data-host style="margin-top:8px;"></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;"></div>`;
  const $ = (s) => vp.querySelector(s);
  $('[data-run]').addEventListener('click', () => {
    const host = $('[data-host]');
    host.replaceChildren();
    host.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
    let won = 0;
    for (const [sel, name] of LIBRARY) {
      const app = `.app-chip { background: ${GREEN}; }`;
      const lib = `${sel} { background: #3D5AFE; color: #fff; }`;
      const el = document.createElement('span');
      host.append(el);
      const root = el.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${layered ? `@layer library, app;\n@layer app { ${app} }\n@layer library { ${lib} }` : `${app}\n${lib}`}
.ds-chip { font: 12px/1.2 system-ui, sans-serif; border: 0; border-radius: 999px; padding: 8px 12px; min-height: 32px; }</style>
<div class="ds-toolbar"><button type="button" class="ds-chip app-chip is-active">${name}</button></div>`;
      if (getComputedStyle(root.querySelector('button')).backgroundColor === GREEN) won++;
    }
    $('[data-out]').innerHTML = layered
      ? `<strong style="color:${OK};">${won} of 6 app overrides win as written.</strong> A later layer beats an earlier one whatever the selectors, so the app needs no <code>!important</code> and no extra classes.`
      : `<strong style="color:${BAD};">${won} of 6 app overrides win.</strong> Every library selector is at least as specific as one class, and the library loads last. Each fix now means <code>!important</code> or a longer selector.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
