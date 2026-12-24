import test from 'node:test';
import assert from 'node:assert/strict';
import { overrides, fontFaceCss, familyFromFile, FALLBACKS } from '../../src/assets/js/tools/fonts.mjs';

test('size-adjust matches the widths, and the vertical overrides undo it, as CSS Fonts 5 scales them', () => {
  const o = overrides({ width: 52035, ascent: 1031, descent: 219, lineGap: 0 }, { width: 50000 }, 1000);
  assert.deepEqual(o, { sizeAdjust: 104.07, ascent: 99.07, descent: 21.04, lineGap: 0 });
  const back = (o.ascent / 100) * (o.sizeAdjust / 100) * 1000;
  assert.ok(Math.abs(back - 1031) < 1);
});

test('a negative line gap from rounding is written as zero', () => {
  assert.equal(overrides({ width: 100, ascent: 900, descent: 300, lineGap: -0.4 }, { width: 100 }, 1000).lineGap, 0);
});

test('the CSS names every local font that shares the fallback widths, and the stack to use', () => {
  const css = fontFaceCss({ family: 'Plus Jakarta Sans', fallback: 'arial', o: { sizeAdjust: 104.07, ascent: 99.07, descent: 21.04, lineGap: 0 } });
  assert.equal(css, `@font-face {
  font-family: "Plus Jakarta Sans Fallback";
  src: local("Arial"), local("Helvetica"), local("Liberation Sans");
  size-adjust: 104.07%;
  ascent-override: 99.07%;
  descent-override: 21.04%;
  line-gap-override: 0%;
}

body {
  font-family: "Plus Jakarta Sans", "Plus Jakarta Sans Fallback", sans-serif;
}`);
});

test('quotes and backslashes in a family name cannot break out of the string', () => {
  const css = fontFaceCss({ family: 'Evil"; } body { color: red', fallback: 'georgia', o: { sizeAdjust: 100, ascent: 90, descent: 20, lineGap: 0 } });
  assert.ok(css.includes('font-family: "Evil\\"; } body { color: red Fallback";'));
  assert.equal(css.split('@font-face').length, 2);
});

test('a family name is guessed from the file name, without subsets, weights and formats', () => {
  assert.equal(familyFromFile('plus-jakarta-sans-latin.woff2'), 'Plus Jakarta Sans');
  assert.equal(familyFromFile('Inter-VariableFont_opsz,wght.ttf'), 'Inter');
  assert.equal(familyFromFile('roboto-v30-latin-ext-regular.woff'), 'Roboto');
  assert.equal(familyFromFile('SourceSerif4-SemiboldItalic.otf'), 'SourceSerif4');
  assert.equal(familyFromFile('.woff2'), 'My Font');
});

test('every fallback group names its generic family and at least one local font', () => {
  for (const [id, f] of Object.entries(FALLBACKS)) {
    assert.ok(f.locals.length && ['sans-serif', 'serif', 'monospace'].includes(f.generic), id);
  }
});
