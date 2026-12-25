import { test } from 'node:test';
import assert from 'node:assert/strict';
import stylelint from 'stylelint';
import plugins from '../stylelint/index.js';

async function warnings(ruleName, code) {
  const { results } = await stylelint.lint({ code, config: { plugins, rules: { [ruleName]: true } } });
  return results[0].warnings.map((w) => w.text);
}

// Each rule: the case's broken code is reported once per fault, its fix and allowed exceptions are not.
const cases = {
  '@frontendcasebook/outline-none-needs-focus-visible': {
    bad: ['* { outline: none }', '*:focus { outline: none }', '.cbk-fv-broken:focus { outline: none !important; }', 'button { outline: 0; }', 'a { outline-style: none; }'],
    good: [
      `*:focus:not(:focus-visible) {
  outline: none;
}
*:focus-visible {
  outline: 2px solid var(--focus-ring-color, #4E7A68);
  outline-offset: 3px;
  border-radius: 4px;
}`,
      '.ring:focus-visible { outline: 2px solid transparent; box-shadow: 0 0 0 3px var(--ring); }',
    ],
  },
  '@frontendcasebook/no-100vh': {
    bad: ['.checkout { height: 100vh; }', '.shell { min-height: calc(100vh - 64px); }', '.app { min-height: 100dvh; min-height: 100vh; }'],
    good: [
      `.checkout {
  min-height: 100vh;               /* older browsers */
  min-height: 100dvh;              /* follows the toolbar as it shows and hides */
}`,
      '.hero { height: 100svh; }',
      '.bar { height: 50vh; width: 100vh; }',
    ],
  },
  '@frontendcasebook/no-100vw': {
    bad: [`/* ✗ 100vw counts the space under a classic scrollbar */
.hero {
  width: 100vw;       /* 1000px, but only 985px is free */
  background: #0066ff;
}`, '.band { min-width: 100vw; }'],
    good: ['.hero { width: 100%;        /* always fits the content area */ }', '.bleed { width: auto; }', '.x { height: 100vw; }', '.menu { width: 360px; max-width: calc(100vw - 16px); }'],
  },
  '@frontendcasebook/content-visibility-needs-intrinsic-size': {
    bad: ['.entry { content-visibility: auto; }'],
    good: [
      `.entry {
  content-visibility: auto;              /* skip layout and paint while off-screen */
  contain-intrinsic-size: auto 220px;    /* 220px until rendered once, then the remembered height */
}`,
      '.panel { content-visibility: hidden; }',
      '.entry { content-visibility: auto; contain-intrinsic-height: auto 300px; }',
    ],
  },
  '@frontendcasebook/no-layout-animation': {
    bad: [
      `@keyframes cbk-ctg-left {
  0%   { left: 4px; }
  50%  { left: calc(100% - 50px); }
  100% { left: 4px; }
}`,
      '.tooltip { transition: left 250ms ease-out; }',
      '.panel { transition: opacity 200ms, width 300ms cubic-bezier(0.4, 0, 0.2, 1); }',
      '.panel { transition-property: opacity, margin-top; }',
    ],
    good: [
      `.tooltip {
  transform: translateX(-100%);
  transition: transform 250ms ease-out;
}
.tooltip.is-open { transform: translateX(0); }`,
      '.btn { transition: background-color 150ms, box-shadow 150ms; }',
      '@keyframes fade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; } }',
      '.x { transition: all 200ms cubic-bezier(0.4, 0, 0.2, 1); }',
    ],
  },
  '@frontendcasebook/will-change-from-script': {
    bad: ['.cbk-wc .card { will-change: transform, opacity; }', '* { will-change: transform; }'],
    good: ['.card { will-change: auto; }', '.card { transform: translateY(0); transition: transform 200ms; }'],
  },
};

for (const [rule, { bad, good }] of Object.entries(cases)) {
  test(`${rule} reports the case's broken code`, async () => {
    for (const code of bad) {
      const w = await warnings(rule, code);
      assert.equal(w.length, 1, `${code}\n${w.join('\n')}`);
      assert.match(w[0], /See https:\/\/frontendcasebook\.com\/[a-z0-9-]+\/ \(@frontendcasebook\//);
    }
  });
  test(`${rule} accepts the case's fix`, async () => {
    for (const code of good) assert.deepEqual(await warnings(rule, code), [], code);
  });
}
