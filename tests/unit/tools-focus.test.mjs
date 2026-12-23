import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tabOrder, explainFocus, jumps } from '../../src/assets/js/tools/focus.mjs';

const captures = JSON.parse(readFileSync(new URL('../fixtures/tools/focus/captures.json', import.meta.url), 'utf8'));
const scene = (name, browser = 'chromium') => captures.find((c) => c.scene.startsWith(name) && c.browser.startsWith(browser));
const ids = (c, list) => list.map((i) => c.facts[i].label.split('#')[1]?.split('.')[0] || c.facts[i].label);
const found = (c) => {
  const r = explainFocus(c);
  return Object.fromEntries(Object.entries(r.found).map(([k, v]) => [k, v.map((x) => (typeof x === 'number' ? ids(c, [x])[0] : `${ids(c, [x.from])[0]} ${x.way} to ${ids(c, [x.to])[0]}`))]));
};
const inside = (c, i, outer) => {
  for (let p = c.facts[i].parent; p !== -1; p = c.facts[p].parent) if (p === outer) return true;
  return false;
};

test('the Tab order is the one Chromium really follows, pressing Tab through each scene', () => {
  const runs = captures.filter((c) => c.browser.startsWith('chromium'));
  assert.equal(runs.length, 5);
  for (const c of runs) assert.deepEqual(ids(c, tabOrder(c.facts)), ids(c, c.tabs), c.scene);
});

test('Firefox follows the same order, and also stops on scroll containers that hold something focusable', () => {
  for (const c of captures.filter((x) => x.browser.startsWith('firefox'))) {
    const order = tabOrder(c.facts);
    const extra = c.tabs.filter((i) => !order.includes(i));
    for (const i of extra) assert.ok(c.facts[i].scroller && order.some((j) => inside(c, j, i)), `${c.scene}: ${ids(c, [i])}`);
    assert.deepEqual(c.tabs.filter((i) => order.includes(i)), order, c.scene);
  }
});

test('WebKit, with its default keyboard settings, stops on fewer elements, in the same relative order', () => {
  for (const c of captures.filter((x) => x.browser.startsWith('webkit'))) {
    const order = tabOrder(c.facts);
    assert.deepEqual(order.filter((i) => c.tabs.includes(i)), c.tabs, c.scene);
  }
  assert.deepEqual(ids(scene('scroll', 'webkit'), scene('scroll', 'webkit').tabs), ['zero'], 'only the scroller with tabindex="0"');
});

test('positive tabindex comes first, ascending, ties in tree order; "+1px" parses as 1, past 32 bits is ignored', () => {
  const c = scene('tabindex');
  assert.deepEqual(ids(c, c.stops).slice(0, 9), ['t1', 't1b', 't2a', 't2b', 't3', 'big', 'z', 'huge', 't0']);
  assert.deepEqual(found(c).positive, ['t1', 't1b', 't2a', 't2b', 't3', 'big']);
});

test('one stop per radio group, and a reason for everything left out', () => {
  const c = scene('tabindex');
  assert.ok(ids(c, c.stops).includes('s2') && !ids(c, c.stops).includes('s1'), 'the checked radio');
  assert.ok(ids(c, c.stops).includes('c1') && !ids(c, c.stops).includes('c2'), 'the first radio when none is checked');
  const why = Object.fromEntries(explainFocus(c).skipped.map((s) => [ids(c, [s.i])[0], s.why]));
  assert.deepEqual(why, { s1: 'radio', s3: 'radio', c2: 'radio', inside: 'closed-details', neg: 'negative', hid: 'hidden', dn: 'display-none', vh: 'visibility', in: 'inert', fd: 'disabled' });
});

test('the sample: each fault is found, in all three engines', () => {
  for (const c of captures.filter((x) => x.scene.startsWith('sample'))) {
    const f = found(c);
    assert.deepEqual(f.positive, ['button'], c.browser);
    assert.deepEqual(f['hidden-focus'], ['input.sr-only'], c.browser);
    assert.deepEqual(f['aria-hidden'], ['a'], c.browser);
    assert.deepEqual(f.scroller, ['div.terms'], c.browser);
    assert.deepEqual(f.jump, ['button up to a.skip', 'a left to a', 'a left to a'], c.browser);
    assert.equal(explainFocus(c).standIns.length, 1, 'the switch whose track draws the ring is not a fault');
  }
});

test('reading order: reversed rows and columns jump, a right-hand sidebar and right-to-left text do not', () => {
  for (const c of captures.filter((x) => x.scene.startsWith('reading'))) {
    assert.deepEqual(found(c).jump, ['r1 left to r2', 'r2 left to r3', 'c1 up to c2', 'p1 left to p2'], c.browser);
  }
  const box = (x, y, w = 50, h = 20) => ({ box: { x, y, w, h } });
  const seen = [box(0, 0), box(0, 100), box(300, 0)].map((m, i) => ({ ...m, i }));
  assert.deepEqual(jumps(seen, ['ltr', 'ltr', 'ltr']), [], 'up and to the right is a new column');
});

test('scroll containers: one with nothing focusable inside is a stop in Chromium; tabindex="-1" shuts it out everywhere', () => {
  for (const c of captures.filter((x) => x.scene.startsWith('scroll'))) {
    const f = found(c);
    assert.deepEqual(f.scroller, ['plain', 'inner'], c.browser);
    assert.deepEqual(f['scroller-shut'], ['neg'], c.browser);
    assert.ok(!ids(c, c.stops).includes('clip') && !ids(c, c.stops).includes('short'), 'overflow: hidden and content that fits are not scrollers');
  }
});

test('invisible stops: focus styles are applied before measuring, and a stand-in that draws the ring is not a fault', () => {
  for (const c of captures.filter((x) => x.scene.startsWith('invisible'))) {
    assert.deepEqual(found(c)['hidden-focus'], ['sr', 'cb2', 'ghost', 'far', 'cut', 'zero'], c.browser);
    assert.deepEqual(explainFocus(c).standIns.map((s) => ids(c, [s.i])[0]), ['cb1'], c.browser);
  }
});
