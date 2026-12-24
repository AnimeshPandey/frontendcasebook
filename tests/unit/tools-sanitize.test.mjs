import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitize, serialize, tracker } from '../../src/assets/js/tools/sanitize.mjs';

const el = (name, attrs = [], ...children) => ({ type: 'element', name, attrs, children: children.map((c) => (typeof c === 'string' ? { type: 'text', data: c } : c)) });
const page = (head, body, lang = [['lang', 'en']]) => el('html', lang, el('head', [], ...head), el('body', [], ...body));
const okHead = [el('meta', [['name', 'viewport'], ['content', 'width=device-width, initial-scale=1']]), el('title', [], 'Shop')];

test('trackers go, wherever the builder put them', () => {
  const root = page(okHead, [
    el('script', [], "(function(w,d,s,l,i){j.src='https://www.googletagmanager.com/gtm.js?id='+i})(window,document,'script','dataLayer','GTM-XXXX');"),
    el('noscript', [], el('img', [['height', '1'], ['width', '1'], ['src', 'https://www.facebook.com/tr?id=1&ev=PageView']])),
    el('script', [['src', 'https://static.hotjar.com/c/hotjar-1.js']]),
    el('img', [['src', 'https://px.example.net/p.gif'], ['width', '1'], ['height', '1']]),
    el('script', [['src', '/app.js']]),
  ]);
  const f = sanitize(root);
  assert.deepEqual(f.tracker, ['Google Tag Manager', 'the Meta Pixel', 'Hotjar', 'a 1 by 1 pixel image']);
  assert.match(serialize(root), /<script src="\/app.js"><\/script>/);
  assert.equal(sanitize(root, { external: true })['external-script'][0], '/app.js');
});

test('inline scripts, handlers and javascript: URLs go; JSON data scripts stay', () => {
  const root = page(okHead, [
    el('script', [], 'alert(1)'),
    el('script', [['type', 'application/ld+json']], '{"@type":"Organization"}'),
    el('button', [['onclick', 'buy()'], ['class', 'btn']], 'Buy'),
    el('a', [['href', ' JavaScript:void(0)']], 'Menu'),
  ]);
  const f = sanitize(root);
  assert.equal(f['inline-script'].length, 1);
  assert.deepEqual(f.handler, ['onclick on <button>']);
  assert.deepEqual(f['javascript-url'], ['href on <a>']);
  assert.equal(serialize(root.children[1]), '<body><script type="application/ld+json">{"@type":"Organization"}</script><button class="btn">Buy</button><a>Menu</a></body>');
});

test('a viewport that blocks zoom is rewritten, and a missing one added', () => {
  const zoom = page([el('meta', [['name', 'viewport'], ['content', 'width=device-width, initial-scale=1, maximum-scale=1']]), el('title', [], 'x')], []);
  assert.equal(sanitize(zoom)['viewport-zoom'][0], 'width=device-width, initial-scale=1, maximum-scale=1');
  assert.match(serialize(zoom), /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.ok(sanitize(page([el('meta', [['name', 'viewport'], ['content', 'width=device-width, user-scalable=no']]), el('title', [], 'x')], []))['viewport-zoom']);
  assert.equal(sanitize(page([el('meta', [['name', 'viewport'], ['content', 'width=device-width, maximum-scale=5']]), el('title', [], 'x')], []))['viewport-zoom'], undefined);
  const none = page([el('title', [], 'x')], []);
  assert.ok(sanitize(none)['viewport-missing']);
  assert.match(serialize(none), /^<html lang="en"><head><meta name="viewport"/);
});

test('it reports what only a person can fix, and changes none of it', () => {
  const root = page([el('meta', [['name', 'viewport'], ['content', 'width=device-width']]), el('link', [['rel', 'preconnect'], ['href', 'https://fonts.googleapis.com']]), el('link', [['rel', 'stylesheet'], ['href', 'https://fonts.googleapis.com/css2?family=Inter']])], [
    el('img', [['src', 'hero.jpg']]),
    el('img', [['src', 'line.svg'], ['alt', '']]),
    el('label', [['for', 'email']], 'Email'), el('input', [['id', 'email'], ['type', 'email']]),
    el('label', [], 'Name ', el('input', [['name', 'name']])),
    el('input', [['type', 'search'], ['placeholder', 'Search']]),
    el('input', [['type', 'hidden'], ['name', 'csrf']]),
    el('input', [['aria-label', 'Code']]),
  ], []);
  const before = serialize(root);
  const f = sanitize(root);
  assert.deepEqual(Object.keys(f).sort(), ['google-fonts', 'no-alt', 'no-label', 'no-lang', 'no-title']);
  assert.deepEqual(f['no-alt'], ['hero.jpg']);
  assert.deepEqual(f['no-label'], ['Search']);
  assert.equal(f['google-fonts'].length, 1);
  assert.equal(serialize(root), before);
});

test('serialize escapes text and attributes, and keeps void and raw elements', () => {
  const n = el('p', [['title', 'a "b" & c'], ['hidden', '']], '1 < 2 & 3', el('br'), el('style', [], 'a > b {}'));
  assert.equal(serialize(n), '<p title="a &quot;b&quot; &amp; c" hidden>1 &lt; 2 &amp; 3<br><style>a > b {}</style></p>');
  assert.equal(tracker('https://WWW.GOOGLE-ANALYTICS.COM/analytics.js'), 'Google Analytics');
  assert.equal(tracker('https://cdn.example.com/app.js'), undefined);
});
