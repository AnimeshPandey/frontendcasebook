/**
 * demos/component-storybook-docs.js
 * Export: initDemo(root, { demoType })
 * demoType "toggle": renders a static comparison of a hand-written
 * markdown doc (frozen, references a prop that was renamed away) against
 * a simulated Storybook-style live controls panel (reflects the real,
 * current props). Both panels are static illustrative markup — no real
 * component or Storybook instance runs behind this.
 */
import { wireToggleDemo } from './_demo-utils.js';

function setupBroken(vp) {
  vp.innerHTML = `
    <p class="dk-fs-11 dk-faint dk-m-b8">✗ docs/components/button.md. Last edited 3 months ago, before the prop rename</p>
    <div class="dk-border dk-r-8 dk-p-12-14 dk-bg-surface-2 dk-fs-12-5 dk-lh-1-7">
      <strong>&lt;Button&gt;</strong>
      <table class="dk-w-full dk-collapse dk-mt-8 dk-fs-12">
        <tr class="dk-border-b"><td class="dk-p-4-8-4-0 dk-faint">Prop</td><td class="dk-p-4-0 dk-faint">Type</td></tr>
        <tr><td class="dk-p-4-8-4-0"><code>size</code></td><td class="dk-p-4-0">"small" | "large"</td></tr>
        <tr><td class="dk-p-4-8-4-0"><code>onClick</code></td><td class="dk-p-4-0">function</td></tr>
      </table>
      <p class="dk-m-t10 dk-faint">Usage: <code>&lt;Button size="large"&gt;Continue&lt;/Button&gt;</code></p>
    </div>
    <p class="dk-fs-11 dk-faint dk-m-t8">Reality: size was renamed to variant 3 months ago. This prop is silently ignored: no warning, no error, the doc just lies confidently.</p>
  `;
}

function setupFixed(vp) {
  vp.innerHTML = `
    <p class="dk-fs-11 dk-faint dk-m-b8">✓ Button.stories.tsx. Controls generated from Button's real prop types, every render</p>
    <div class="dk-border dk-r-8 dk-p-12-14 dk-bg-surface-2 dk-fs-12-5 dk-lh-1-7">
      <strong>Button</strong> <span class="dk-faint dk-fs-11">. Live controls, from Button.tsx's real props</span>
      <table class="dk-w-full dk-collapse dk-mt-8 dk-fs-12">
        <tr class="dk-border-b"><td class="dk-p-4-8-4-0 dk-faint">Control</td><td class="dk-p-4-0 dk-faint">Value</td></tr>
        <tr><td class="dk-p-4-8-4-0"><code>variant</code></td><td class="dk-p-4-0">select: primary | secondary</td></tr>
        <tr><td class="dk-p-4-8-4-0"><code>onClick</code></td><td class="dk-p-4-0">action logger</td></tr>
      </table>
      <p class="dk-m-t10 dk-c-accent-ink">size doesn't appear. There's no prop type to generate it from anymore.</p>
    </div>
    <p class="dk-fs-11 dk-faint dk-m-t8">Rendered live from the real Button component, this panel can't show a prop that no longer exists.</p>
  `;
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setupBroken(vp),
    renderFixed: (vp) => setupFixed(vp),
  });
}
