import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><div id=root></div>');
const observers = [];
Object.assign(globalThis, { window: dom.window, document: dom.window.document, MutationObserver: dom.window.MutationObserver, IS_REACT_ACT_ENVIRONMENT: true });
globalThis.ResizeObserver = class { constructor(cb) { this.cb = cb; observers.push(this); } observe() {} disconnect() { this.off = true; } };

const { createElement: h, act } = await import('react');
const { createRoot } = await import('react-dom/client');
const { useIsClipped } = await import('../react.js');

test('useIsClipped reports clipping and stops watching on unmount', async () => {
  let width = 200;
  const seen = [];
  function Name() {
    const [ref, clipped] = useIsClipped();
    seen.push(clipped);
    return h('span', { ref: (el) => { if (el) Object.defineProperties(el, { scrollWidth: { get: () => 150, configurable: true }, clientWidth: { get: () => width, configurable: true } }); ref(el); } }, 'Ada Lovelace');
  }
  const root = createRoot(document.getElementById('root'));
  await act(() => root.render(h(Name)));
  assert.equal(seen.at(-1), false);
  width = 100;
  await act(() => observers.at(-1).cb());
  assert.equal(seen.at(-1), true);
  await act(() => root.unmount());
  assert.ok(observers.at(-1).off);
});
