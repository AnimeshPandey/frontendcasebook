import { wireToggleDemo } from './_demo-utils.js';

const SELECTORS = {
  // "visable" is the typo. Everything else is the same in both versions.
  broken: '.pay:hover, .pay:focus-visible, .pay:focus-visable',
  fixed: '.pay:is(:hover, :focus-visible, :focus-visable)',
};

const draw = (vp, selector) => {
  vp.innerHTML = `<div data-host></div>
    <pre class="dk-mt-8 dk-m-0 dk-fs-13 dk-break"><code data-rule></code></pre>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const host = vp.querySelector('[data-host]').attachShadow({ mode: 'open' });
  host.innerHTML = `<style></style>
    <style>.pay { min-height: 44px; margin: 0 8px 0 0; padding: 8px 18px; font: inherit; font-weight: 700; color: inherit; background: transparent; border: 2px solid currentColor; border-radius: 8px; cursor: pointer; }</style>
    <button type="button" class="pay">Pay now</button><button type="button" class="pay">Pay later</button>`;
  const style = host.querySelector('style');
  const rule = `${selector} {\n  background: gold;\n  color: black;\n}`;
  style.textContent = rule;
  vp.querySelector('[data-rule]').textContent = rule;
  // Ask the browser what it kept.
  const kept = style.sheet.cssRules.length;
  const status = vp.querySelector('[data-state]');
  status.textContent = kept ? 'The browser kept the rule. Hover or focus a button.' : 'The browser threw the whole rule away. Hover and focus change nothing.';
  status.className = kept ? 'dk-ok' : 'dk-bad';
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, SELECTORS.broken),
    renderFixed: (vp) => draw(vp, SELECTORS.fixed),
  });
}
