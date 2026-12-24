import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSlot, slotAt, sizesAttr, candidates, needs, build, ORDER } from '../../src/assets/js/tools/images.mjs';

test('slot widths read vw, px, sums and min()', () => {
  assert.deepEqual(parseSlot('100vw'), { terms: [{ vw: 100, px: 0 }], text: '100vw' });
  assert.deepEqual(parseSlot(' 50vw - 24px '), { terms: [{ vw: 50, px: -24 }], text: 'calc(50vw - 24px)' });
  assert.deepEqual(parseSlot('calc(33.33vw + 8px)'), { terms: [{ vw: 33.33, px: 8 }], text: 'calc(33.33vw + 8px)' });
  assert.deepEqual(parseSlot('560px'), { terms: [{ vw: 0, px: 560 }], text: '560px' });
  assert.deepEqual(parseSlot('min(100vw - 32px, 1200px)'), { terms: [{ vw: 100, px: -32 }, { vw: 0, px: 1200 }], text: 'min(calc(100vw - 32px), 1200px)' });
  assert.throws(() => parseSlot('50%'), /vw or px/);
  assert.throws(() => parseSlot('20em'), /vw or px/);
  assert.throws(() => parseSlot(''), /width/);
});

test('a slot is worked out at a viewport, never below zero', () => {
  assert.equal(slotAt(parseSlot('100vw - 32px'), 375), 343);
  assert.equal(slotAt(parseSlot('min(100vw - 32px, 1200px)'), 1920), 1200);
  assert.equal(slotAt(parseSlot('10vw - 100px'), 320), 0);
});

const RULES = [
  { min: null, slot: parseSlot('100vw - 32px') },
  { min: 768, slot: parseSlot('50vw - 24px') },
  { min: 1200, slot: parseSlot('560px') },
];

test('sizes lists the widest breakpoint first, so the first match is the right one', () => {
  assert.equal(sizesAttr(RULES), '(min-width: 1200px) 560px, (min-width: 768px) calc(50vw - 24px), calc(100vw - 32px)');
  assert.equal(sizesAttr([{ min: null, slot: parseSlot('100vw') }]), '100vw');
  assert.equal(sizesAttr(RULES, { auto: true }), 'auto, (min-width: 1200px) 560px, (min-width: 768px) calc(50vw - 24px), calc(100vw - 32px)');
});

test('the needs table gives the pixels each screen asks for and the file that covers them', () => {
  const widths = candidates(RULES, { dpr: 2, source: 2400 });
  const rows = needs(RULES, { widths, dpr: 2 });
  const at = (v) => rows.find((r) => r.viewport === v);
  assert.deepEqual(at(375), { viewport: 375, slot: 343, need: [343, 686], pick: [480, 768] });
  assert.deepEqual(at(1199), { viewport: 1199, slot: 576, need: [576, 1152], pick: [640, 1280] });
  assert.deepEqual(at(1440), { viewport: 1440, slot: 560, need: [560, 1120], pick: [640, 1280] });
});

test('candidate widths cover the smallest and largest need, the width just below a breakpoint included, capped at the source', () => {
  assert.equal(needs(RULES, { widths: [], dpr: 2 }).find((r) => r.viewport === 767).slot, 735);
  assert.deepEqual(candidates(RULES, { dpr: 2, source: 2400 }), [320, 480, 640, 768, 960, 1080, 1280, 1440, 1600]);
  assert.deepEqual(candidates(RULES, { dpr: 3, source: 1000 }), [320, 480, 640, 768, 960, 1000]);
  assert.deepEqual(candidates([{ min: null, slot: parseSlot('100vw') }], { dpr: 1, source: 4000 }), [320, 480, 640, 768, 960, 1080, 1280, 1440, 1600, 1920, 2048, 2560]);
});

test('build writes a picture for extra formats, sized and prioritised for the LCP image', () => {
  const r = build({ pattern: '/img/hero-{w}.{ext}', ext: 'jpg', formats: ['avif', 'webp'], width: 2400, height: 1600, alt: 'A fern on a "sunny" sill', lcp: true, dpr: 2, rules: RULES });
  assert.equal(r.html, `<picture>
  <source type="image/avif" srcset="/img/hero-320.avif 320w, /img/hero-480.avif 480w, /img/hero-640.avif 640w, /img/hero-768.avif 768w, /img/hero-960.avif 960w, /img/hero-1080.avif 1080w, /img/hero-1280.avif 1280w, /img/hero-1440.avif 1440w, /img/hero-1600.avif 1600w" sizes="(min-width: 1200px) 560px, (min-width: 768px) calc(50vw - 24px), calc(100vw - 32px)">
  <source type="image/webp" srcset="/img/hero-320.webp 320w, /img/hero-480.webp 480w, /img/hero-640.webp 640w, /img/hero-768.webp 768w, /img/hero-960.webp 960w, /img/hero-1080.webp 1080w, /img/hero-1280.webp 1280w, /img/hero-1440.webp 1440w, /img/hero-1600.webp 1600w" sizes="(min-width: 1200px) 560px, (min-width: 768px) calc(50vw - 24px), calc(100vw - 32px)">
  <img src="/img/hero-768.jpg" srcset="/img/hero-320.jpg 320w, /img/hero-480.jpg 480w, /img/hero-640.jpg 640w, /img/hero-768.jpg 768w, /img/hero-960.jpg 960w, /img/hero-1080.jpg 1080w, /img/hero-1280.jpg 1280w, /img/hero-1440.jpg 1440w, /img/hero-1600.jpg 1600w" sizes="(min-width: 1200px) 560px, (min-width: 768px) calc(50vw - 24px), calc(100vw - 32px)" width="2400" height="1600" alt="A fern on a &quot;sunny&quot; sill" fetchpriority="high">
</picture>`);
  assert.equal(r.files, 27);
});

test('build writes a lazy img with no extra formats, and sizes="auto" only when lazy', () => {
  const r = build({ pattern: '/a-{w}.{ext}', ext: 'png', formats: [], width: 800, height: 600, alt: '', lcp: false, dpr: 1, auto: true, rules: [{ min: null, slot: parseSlot('300px') }] });
  assert.equal(r.html, '<img src="/a-320.png" srcset="/a-320.png 320w" sizes="auto, 300px" width="800" height="600" alt="" loading="lazy" decoding="async">');
  const lcp = build({ pattern: '/a-{w}.{ext}', ext: 'png', formats: [], width: 800, height: 600, alt: '', lcp: true, dpr: 1, auto: true, rules: [{ min: null, slot: parseSlot('300px') }] });
  assert.ok(!lcp.html.includes('auto'));
});

test('it warns about a source too small, a slot wider than the screen and a missing default', () => {
  const r = build({ pattern: '/a-{w}.{ext}', ext: 'jpg', formats: [], width: 900, height: 600, alt: 'x', lcp: false, dpr: 2, rules: [{ min: 1000, slot: parseSlot('560px') }, { min: 400, slot: parseSlot('480px') }] });
  assert.deepEqual(r.warnings.map((w) => w.id), ['no-default', 'too-small', 'wider-than-screen']);
  assert.deepEqual(r.warnings.find((w) => w.id === 'too-small').at, { viewport: 1000, need: 1120 });
  assert.deepEqual(r.warnings.find((w) => w.id === 'wider-than-screen').at, { viewport: 400, slot: 480 });
  assert.ok(ORDER.includes('too-small'));
});

test('a pattern without {w} is refused', () => {
  assert.throws(() => build({ pattern: '/hero.jpg', ext: 'jpg', formats: [], width: 900, height: 600, alt: '', lcp: false, dpr: 2, rules: RULES }), /\{w\}/);
});
