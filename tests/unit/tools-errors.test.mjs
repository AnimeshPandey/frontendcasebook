import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { prepare, lookup, norm, MAX_LINES } from '../../src/assets/js/tools/errors.mjs';

const require = createRequire(import.meta.url);
const groups = require('../../lib/error-messages.json');
const toolCases = require('../../src/_data/toolCases.js');
const { cases } = require('../../src/_data/manifest.json');
const live = new Set(cases.filter((c) => c.status === 'live').map((c) => c.slug));
const data = prepare(toolCases.errors);
const top = (text) => lookup(text, data).results[0];
const prose = (slug) => norm(readFileSync(new URL(`../../src/cases/${slug}/index.njk`, import.meta.url), 'utf8')
  .replace(/^---[\s\S]*?\n---/, '').replace(/\{#[\s\S]*?#\}/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&'));

test('every message links a live case whose prose quotes or names it', () => {
  for (const g of groups) {
    assert.ok(live.has(g.slug), `${g.slug} is not live`);
    assert.ok(prose(g.slug).includes(norm(g.says)), `${g.slug} never says "${g.says}"`);
    if (!g.names) assert.equal(top(g.says)?.slug, g.slug, `"${g.says}" does not find ${g.slug}`);
    for (const m of g.messages) {
      assert.ok(m.browser && m.source && /^https:\/\/github\.com\/(v8\/v8|mozilla-firefox\/firefox|WebKit\/WebKit|chromium\/chromium)\/blob\//.test(m.url), `${m.text} has no browser source`);
    }
  }
  assert.equal(toolCases.errors.groups.length, groups.length);
});

test('each message, filled in, finds its own case and browser', () => {
  for (const g of groups) for (const m of g.messages) {
    const r = top(`Uncaught ${m.text.replaceAll('{}', 'item')} at app.js:1:2`);
    assert.equal(r?.slug, g.slug, m.text);
    assert.equal(r.template, m.text, m.text);
    assert.equal(r.tier, 'message');
  }
});

test('messages captured from Playwright Chromium, Firefox and WebKit find the right case', () => {
  const captured = require('../fixtures/tools/errors/browser-messages.json');
  assert.ok(captured.messages.length >= 30);
  for (const c of captured.messages) {
    const r = top(c.message);
    assert.equal(r?.slug, c.slug, `${c.engine}: ${c.message}`);
    if (r.tier === 'message') assert.ok(r.browser.toLowerCase().includes(c.engine === 'webkit' ? 'safari' : c.engine), `${c.engine} printed "${c.message}", matched as ${r.browser}`);
  }
});

test('the most specific match wins: messages, then quoted symptoms, then log signatures', () => {
  const csp = top("Executing inline script violates the following Content Security Policy directive 'script-src 'self''. Either the 'unsafe-inline' keyword…");
  assert.deepEqual([csp.slug, csp.tier, csp.browser], ['csp-inline-script', 'message', 'Chromium']);
  const ro = top('ResizeObserver loop completed with undelivered notifications.');
  assert.deepEqual([ro.slug, ro.tier], ['resize-observer-loop', 'symptom']);
  const react = top('Uncaught Error: Minified React error #418; visit https://react.dev/errors/418');
  assert.deepEqual([react.slug, react.tier], ['hydration-two-trees', 'signature']);
  const frameSrc = top('Framing \'https://x.example/\' violates the following Content Security Policy directive: "frame-src \'none\'". The request has been blocked.');
  assert.deepEqual([frameSrc.slug, frameSrc.tier], ['csp-inline-script', 'signature']);
  const clone = top('DataCloneError: The object could not be cloned.');
  assert.equal(clone.browser, 'Firefox');
});

test('pasting the reader\'s way: quotes, case, several lines, part of a message', () => {
  assert.equal(top('CONTENT-SECURITY-POLICY: THE PAGE\'S SETTINGS BLOCKED AN INLINE SCRIPT (SCRIPT-SRC-ELEM) FROM BEING EXECUTED BECAUSE IT VIOLATES THE FOLLOWING DIRECTIVE: "SCRIPT-SRC \'SELF\'"').slug, 'csp-inline-script');
  const many = lookup('noise line\nTypeError: this.save is not a function\n  at Timeout._onTimeout (app.js:4:10)\nTypeError: this.save is not a function\n', data);
  assert.deepEqual([many.lines, many.matched, many.results.length, many.results[0].count], [4, 2, 1, 2]);
  const part = lookup('is not valid JSON', data);
  assert.ok(part.partial && part.results.every((r) => r.slug === 'promise-chain-errors'));
  assert.equal(lookup('short', data).results.length, 0);
  assert.equal(lookup('A sentence about something else entirely, with no error in it.', data).results.length, 0);
});

test('worst cases: huge pastes are capped, emoji and other scripts do not throw', () => {
  const big = `${'🙂 名前 שלום '.repeat(50)}\n`.repeat(MAX_LINES + 200) + 'TypeError: this.save is not a function';
  const r = lookup(big, data);
  assert.equal(r.lines, MAX_LINES);
  assert.equal(r.truncated, 201);
  assert.equal(r.results.length, 0);
  assert.equal(lookup('', data).results.length, 0);
  assert.equal(top(`Uncaught TypeError: Cannot read properties of undefined (reading '${'x'.repeat(5000)}')`).slug, 'paste-error-without-learning');
});
