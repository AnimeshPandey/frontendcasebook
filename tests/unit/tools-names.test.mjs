import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { explainNames, labelInName, kind } from '../../src/assets/js/tools/names.mjs';

const captures = JSON.parse(readFileSync(new URL('../fixtures/tools/names/captures.json', import.meta.url), 'utf8'));
const runs = captures.filter((c) => !c.browser.startsWith('chromium-ax'));
const scene = (name, browser = 'chromium 1') => runs.find((c) => c.scene.startsWith(name) && c.browser.startsWith(browser));
const id = (it) => it.label.split('#')[1]?.split('.')[0] || it.label;
const byId = (c) => Object.fromEntries(explainNames(c).items.filter((it) => it.label.includes('#')).map((it) => [id(it), it]));

test('every name matches the one in Chromium\'s own accessibility tree', () => {
  let compared = 0;
  for (const c of runs.filter((x) => x.browser.startsWith('chromium 1'))) {
    const ax = captures.find((x) => x.browser.startsWith('chromium-ax') && x.scene === c.scene).ax;
    for (const it of c.items) {
      const a = ax[id(it)];
      if (!a) continue;
      compared++;
      assert.equal(it.name, a.ignored ? '' : a.name.replace(/\s+/g, ' ').trim(), `${c.scene}: ${it.label}`);
    }
  }
  assert.ok(compared >= 50, `compared ${compared}`);
});

test('Chromium, Firefox and WebKit give the same names, sources and findings', () => {
  const sig = (c) => JSON.stringify(explainNames(c).items.map((i) => [i.label, i.role, i.name, i.source, i.findings]));
  for (const c of runs.filter((x) => x.browser.startsWith('chromium 1'))) {
    const others = runs.filter((x) => x.scene === c.scene && x !== c);
    assert.equal(others.length, 2);
    for (const o of others) assert.equal(sig(o), sig(c), `${o.browser}: ${c.scene}`);
  }
});

test('where each name came from', () => {
  const it = byId(scene('where'));
  const src = Object.fromEntries(Object.entries(it).map(([k, v]) => [k, v.source]));
  assert.deepEqual(
    { lb: src.lb, al: src.al, wrap: src.wrap, fr: src.fr, ti: src.ti, ph: src.ph, ta: src.ta, ap: src.ap, ct: src.ct, sb: src.sb, sv: src.sv, ri: src.ri, im: src.im, sv1: src.sv1, lk: src.lk },
    { lb: 'aria-labelledby', al: 'aria-label', wrap: 'label', fr: 'label', ti: 'title', ph: 'placeholder', ta: 'placeholder', ap: 'aria-placeholder', ct: 'contents', sb: 'default', sv: 'value', ri: 'alt', im: 'alt', sv1: 'svg-title', lk: 'contents' },
  );
  assert.equal(it.lb.name, 'Billing address', 'aria-labelledby beats aria-label and title');
  assert.equal(scene('where').hidden, 2, 'hidden and aria-hidden buttons are left out');
});

test('placeholder is the last resort for text fields, as HTML-AAM 4.1.1 says', () => {
  const it = byId(scene('where'));
  assert.equal(it.ph.name, 'Email');
  assert.equal(it.ap.name, 'Fax');
  assert.equal(it.ti.name, 'Phone', 'title comes before placeholder');
});

test('the findings scene: each rule fires where it should and nowhere else', () => {
  const r = explainNames(scene('findings'));
  const ids = (list) => list.map((i) => id(r.items[i]));
  assert.deepEqual(ids(r.found['no-name']), ['none', 'nolink', 'miss']);
  assert.deepEqual(ids(r.found['placeholder-only']), ['ph']);
  assert.deepEqual(ids(r.found['img-no-alt']), ['noalt']);
  assert.deepEqual(ids(r.found['label-in-name']), ['lin1']);
  assert.deepEqual(r.found['labelledby-missing'].map((x) => [x.label, x.missing]), [['input#miss', ['gone']], ['div#misd', ['also-gone', 'nope']], ['input#half', ['gone2']]]);
  assert.deepEqual(r.dupes.map((d) => [d.role, d.name, d.items.map((i) => id(r.items[i]))]), [['link', 'Read more', ['d1', 'd2', 'd3']], ['button', 'Edit', ['e1', 'e2']]]);
  assert.equal(r.found['title-only'], undefined, 'title="Close" on a button with text loses to the text');
});

test('the sample: an unnamed logo link, an icon button, a placeholder search, repeated rows and a mismatched label', () => {
  for (const c of runs.filter((x) => x.scene.startsWith('sample'))) {
    const r = explainNames(c);
    const count = Object.fromEntries(Object.entries(r.found).map(([k, v]) => [k, v.length]));
    assert.deepEqual(count, { 'no-name': 2, 'img-no-alt': 1, 'placeholder-only': 1, 'label-in-name': 1, duplicate: 2, 'labelledby-missing': 1 }, c.browser);
  }
});

test('label in name: case, punctuation and symbols are ignored, the words must appear in order', () => {
  assert.equal(labelInName('Send', 'Send the form'), true);
  assert.equal(labelInName('Send', 'SEND! now'), true);
  assert.equal(labelInName('Send', 'Submit form'), false);
  assert.equal(labelInName('Search', 'Research'), false, 'whole words only');
  assert.equal(labelInName('→', 'Next page'), true, 'a symbol alone is not a text label');
  assert.equal(labelInName('Price (USD)', 'Price'), true, 'text in brackets is left out');
  assert.equal(labelInName('Due date', 'Pick a due date'), true);
  assert.equal(labelInName('保存', '保存する'), false);
  assert.equal(labelInName('保存する', '保存する ファイル'), true);
});

test('kind sorts items into landmarks, headings, images and controls', () => {
  assert.equal(kind({ role: 'navigation', tag: 'nav' }), 'landmark');
  assert.equal(kind({ role: 'heading', tag: 'h2' }), 'heading');
  assert.equal(kind({ role: 'presentation', tag: 'img', presentational: true }), 'image');
  assert.equal(kind({ role: 'button', tag: 'div' }), 'control');
  assert.equal(kind({ role: '', tag: 'div', focusable: true }), 'focusable');
});
