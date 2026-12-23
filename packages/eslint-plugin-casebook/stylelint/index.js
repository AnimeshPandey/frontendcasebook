import { rule, siblings } from './rule.js';

const NONE = /^(none|0)$/i;
const HEIGHT = /^(min-|max-)?(height|block-size)$/i;
const WIDTH = /^(min-)?(width|inline-size)$/i;
const LAYOUT = /^(left|right|top|bottom|inset(-.+)?|(min-|max-)?(width|height)|margin(-.+)?|padding(-.+)?)$/i;
const value = (d) => d.value.replace(/!important/i, '').trim();

export const outlineNone = rule('outline-none-needs-focus-visible', 'focus-visible-not-outline-none',
  (sel) => `outline: none on "${sel}" removes the focus ring for keyboard users. Scope it to :focus:not(:focus-visible) and give :focus-visible an outline.`,
  (root, report) => root.walkDecls(/^outline(-style)?$/i, (d) => {
    if (!NONE.test(value(d)) || d.parent?.type !== 'rule') return;
    if (/:not\(\s*:focus-visible\s*\)/i.test(d.parent.selector)) return;
    report(d, d.parent.selector);
  }));

export const no100vh = rule('no-100vh', 'viewport-units-mobile',
  '100vh is as tall as the screen with the toolbars hidden, so on phones the bottom of this box sits under them. Use 100dvh, with 100vh before it as a fallback.',
  (root, report) => root.walkDecls(HEIGHT, (d) => {
    if (!/\b100vh\b/i.test(d.value)) return;
    const after = siblings(d).slice(siblings(d).indexOf(d) + 1);
    if (after.some((s) => s.prop.toLowerCase() === d.prop.toLowerCase() && /\d(dvh|svh|lvh)\b/i.test(s.value))) return;
    report(d);
  }));

export const no100vw = rule('no-100vw', 'horizontal-scroll-one-pixel',
  '100vw counts the space under a classic scrollbar, so this box is wider than the page and the page scrolls sideways. Use 100%, or width: auto for a full-bleed section.',
  (root, report) => root.walkDecls(WIDTH, (d) => { if (/\b100vw\b/i.test(d.value)) report(d); }));

export const contentVisibility = rule('content-visibility-needs-intrinsic-size', 'content-visibility-sections',
  'content-visibility: auto with no contain-intrinsic-size sizes each skipped section as if it were empty, so the scrollbar jumps as sections render. Add contain-intrinsic-size: auto with an estimated height.',
  (root, report) => root.walkDecls(/^content-visibility$/i, (d) => {
    if (value(d).toLowerCase() !== 'auto') return;
    if (siblings(d).some((s) => /^contain-intrinsic-(size|height|block-size)$/i.test(s.prop))) return;
    report(d);
  }));

export const layoutAnimation = rule('no-layout-animation', 'css-transition-gpu',
  (prop) => `Animating ${prop} makes the browser redo layout on every frame. Move the element with transform instead.`,
  (root, report) => {
    root.walkDecls(/^transition(-property)?$/i, (d) => {
      const props = d.prop.toLowerCase() === 'transition-property'
        ? d.value.split(',').map((s) => s.trim())
        : d.value.split(',').map((s) => s.trim().split(/\s+/).find((t) => !/^[\d.]+m?s$/i.test(t) && !/^(ease|linear|step|cubic|allow)/i.test(t)) ?? '');
      const hit = props.find((p) => LAYOUT.test(p));
      if (hit) report(d, hit);
    });
    root.walkAtRules(/^(-webkit-)?keyframes$/i, (at) => {
      const seen = new Set();
      at.walkDecls(LAYOUT, (d) => { if (!seen.has(d.prop)) { seen.add(d.prop); report(d, d.prop); } });
    });
  });

export const willChange = rule('will-change-from-script', 'will-change-sparingly',
  'will-change in a stylesheet keeps a layer and a stacking context for this element all the time. Set it from script just before the animation and clear it when the animation ends, or leave it out.',
  (root, report) => root.walkDecls(/^will-change$/i, (d) => { if (value(d).toLowerCase() !== 'auto') report(d); }));

const plugins = [outlineNone, no100vh, no100vw, contentVisibility, layoutAnimation, willChange];
export const recommended = {
  plugins,
  rules: Object.fromEntries(plugins.map((p) => [p.ruleName, true])),
};
export default plugins;
