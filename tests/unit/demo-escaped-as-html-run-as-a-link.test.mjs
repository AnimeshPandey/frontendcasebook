import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/escaped-as-html-run-as-a-link.js');

test('the book model: 15, 11, 5 and 0 of 30 placements get out', () => {
  assert.equal(m.PLACEMENTS, 30);
  assert.deepEqual(m.ESCAPERS.map((e) => m.breakouts(e.esc)), [
    [2, 2, 5, 3, 3],
    [0, 2, 4, 3, 2],
    [0, 0, 4, 1, 0],
    [0, 0, 0, 0, 0],
  ]);
  assert.deepEqual(m.ESCAPERS.map((e) => m.sum(m.breakouts(e.esc))), [15, 11, 5, 0]);
});

test('broken: 4 out of the unquoted title, and the website link keeps javascript:alert(1)', () => {
  const p = Object.fromEntries(m.profile(m.ESCAPERS[2].esc).map((x) => [x.name, x]));
  assert.equal(p.unquoted.example.page, '<a title=x onmouseover=alert(1)>');
  assert.equal(p.href.example.page, '<a href="javascript:alert(1)">');
  assert.equal(p.script.example.page, '<script>var q = "&quot;; alert(1); //";</script>');
  assert.deepEqual([p.unquoted.broke, p.href.broke, p.attr.broke], [4, 1, 0]);
});

test('fixed: about:blank for the link, JSON in the script, every symbol an entity', () => {
  assert.equal(m.encodeFor('javascript:alert(1)', 'href'), 'about:blank');
  assert.equal(m.encodeFor('https://esme.example', 'href'), 'https://esme.example');
  assert.equal(m.encodeFor('"; alert(1); //', 'script'), '\\"; alert(1); //');
  assert.equal(m.encodeFor('x onmouseover=alert(1)', 'unquoted'), 'x&#x20;onmouseover&#x3d;alert&#x28;1&#x29;');
});

test('a tab in the scheme gets past the pattern, and the URL parser still reads javascript:', () => {
  const out = m.encodeFor('java\tscript:alert(1)', 'href');
  assert.equal(out, 'java\tscript:alert(1)');
  assert.equal(new URL(out).protocol, 'javascript:');
});
