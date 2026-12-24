/**
 * demos/capture-vs-bubble.js
 * Export: initDemo(root, { demoType })
 * Broken (bubble, the addEventListener default): click order is Inner, Middle, Outer.
 * Fixed (capture: true): click order is Outer, Middle, Inner — the "click outside to
 * close" pattern real component libraries use so an inner stopPropagation() can't hide
 * the click from an outer listener.
 */
import { wireToggleDemo } from '../demos/_demo-utils.js';

const BOX_STYLE = (depth) => `
  padding: ${28 - depth * 8}px;
  border: 2px solid var(--casebook-border);
  border-radius: 8px;
  background: var(--casebook-bg);
  cursor: pointer;
  transition: background-color 0.15s ease;
`;

function template() {
  return `
    <div class="dk-flex dk-wrap dk-gap-16">
      <div id="cvb-outer" style="${BOX_STYLE(0)}" data-box="Outer">
        Outer
        <div id="cvb-middle" style="${BOX_STYLE(1)}" data-box="Middle">
          Middle
          <div id="cvb-inner" style="${BOX_STYLE(2)}" data-box="Inner">
            Inner: click me
          </div>
        </div>
      </div>
      <div class="dk-flex-1 dk-min-w-160">
        <p class="dk-fs-11 dk-faint dk-m-b6">Fire order (last click):</p>
        <ol class="dk-m-0 dk-pl-18 dk-ff-mono-monospace dk-fs-12 dk-lh-16" id="cvb-log"></ol>
      </div>
    </div>
  `;
}

function flash(el) {
  if (!el) return;
  el.style.backgroundColor = 'var(--casebook-accent-soft, var(--casebook-surface-2))';
  setTimeout(() => { el.style.backgroundColor = ''; }, 220);
}

function wireBoxes(viewport, useCapture) {
  const outer = viewport.querySelector('#cvb-outer');
  const middle = viewport.querySelector('#cvb-middle');
  const inner = viewport.querySelector('#cvb-inner');
  const log = viewport.querySelector('#cvb-log');
  const cleanups = [];

  // Clears the log exactly once per click, before any box listener runs.
  // Registered on `viewport` — an ancestor of all three boxes — in the
  // capture phase, so it fires before Outer's own capture-phase listener
  // regardless of which mode the boxes themselves are wired in. A naive
  // "clear when el === e.target" inside each box's own handler is wrong:
  // in capture mode the target fires LAST (Outer, then Middle, then
  // Inner), so clearing there wipes out the entries the earlier listeners
  // just appended.
  const clearHandler = () => { log.innerHTML = ''; };
  viewport.addEventListener('click', clearHandler, { capture: true });
  cleanups.push(() => viewport.removeEventListener('click', clearHandler, { capture: true }));

  [outer, middle, inner].forEach((el) => {
    const handler = (e) => {
      const li = document.createElement('li');
      li.textContent = `${el.dataset.box} (phase ${e.eventPhase === 1 ? 'capture' : e.eventPhase === 3 ? 'bubble' : 'target'})`;
      log.appendChild(li);
      flash(el);
    };
    el.addEventListener('click', handler, { capture: useCapture });
    cleanups.push(() => el.removeEventListener('click', handler, { capture: useCapture }));
  });

  return () => cleanups.forEach((fn) => fn());
}

export function initDemo(root) {
  let unwire = null;

  wireToggleDemo(root, {
    // "broken" = bubble (the addEventListener default) — inner fires first
    renderBroken(viewport) {
      if (unwire) unwire();
      viewport.innerHTML = template();
      unwire = wireBoxes(viewport, false);
    },
    // "fixed" = capture: true — outer fires first, matching real "click outside" widgets
    renderFixed(viewport) {
      if (unwire) unwire();
      viewport.innerHTML = template();
      unwire = wireBoxes(viewport, true);
    },
    defaultState: 'fixed',
  });
}
