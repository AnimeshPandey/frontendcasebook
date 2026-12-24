import { probe, explainOverflow, CAUSES } from './overflow.mjs';

export const WHY = {
  word: 'A long word, URL or token with no place to break.',
  flex: 'A flex item that will not shrink below its content (min-width: auto).',
  grid: 'A grid item whose column grows to fit it (a bare 1fr or auto track).',
  media: 'An image, video or SVG with no max-width.',
  nowrap: 'white-space: nowrap keeps it on one line.',
  positioned: 'Positioned absolute or fixed past the edge.',
  moved: 'Moved by a transform or a negative margin.',
  wide: 'A fixed width or min-width, or 100vw, wider than its container.',
  unknown: 'The cause is not clear: inspect it in DevTools.',
  pushed: 'Pushed out by the element before it. Fix that one first.',
};

export function detective(probe, explain, why) {
  const old = document.getElementById('casebook-overflow');
  for (const el of document.querySelectorAll('[data-casebook-outline]')) {
    el.style.outline = el.dataset.casebookOutline;
    delete el.dataset.casebookOutline;
  }
  if (old) return old.remove();
  const { vw, scroll, culprits, cut } = explain(probe({ refs: true }));
  for (const c of culprits.slice(0, 20)) {
    c.el.dataset.casebookOutline = c.el.style.outline;
    c.el.style.outline = '3px dashed #d4003b';
  }
  const box = document.createElement('div');
  box.id = 'casebook-overflow';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Overflow Detective');
  box.style.cssText = 'all:initial;position:fixed;z-index:2147483647;inset:auto 8px 8px;max-height:45vh;overflow:auto;padding:12px;border:2px solid;border-radius:8px;background:Canvas;color:CanvasText;font:14px/1.45 system-ui,sans-serif;overflow-wrap:anywhere';
  const line = (text) => {
    const p = document.createElement('p');
    p.style.cssText = 'margin:0 0 8px';
    p.textContent = text;
    return p;
  };
  box.append(line(scroll ? `The page scrolls ${scroll}px sideways at ${vw}px wide. Outlined: ${Math.min(culprits.length, 20)}.` : `No sideways scroll at ${vw}px wide.`));
  for (const c of culprits.slice(0, 5)) box.append(line(`${c.past}px past the edge: ${c.path}. ${c.causes.map((k) => why[k]).join(' ')}`));
  if (culprits.length > 5) box.append(line(`And ${culprits.length - 5} more, in the console.`));
  if (cut.length) box.append(line(`${cut.length} ${cut.length === 1 ? 'box cuts' : 'boxes cut'} text off with overflow: hidden.`));
  const close = document.createElement('button');
  close.textContent = 'Close';
  close.style.cssText = 'font:inherit;min-height:44px;padding:0 16px';
  close.onclick = () => detective(probe, explain, why);
  box.append(close);
  document.body.append(box);
  close.focus();
  console.table(culprits.map((c) => ({ path: c.path, past: c.past, causes: c.causes.join(', ') })));
}

export function bookmarklet() {
  const causes = `[${CAUSES.map(([id, test]) => `[${JSON.stringify(id)},${test}]`).join(',')}]`;
  const body = `const CAUSES=${causes};const probe=${probe};const explainOverflow=${explainOverflow};(${detective})(probe,explainOverflow,${JSON.stringify(WHY)});`;
  return `javascript:${encodeURIComponent(`(()=>{${body.replace(/\n\s*/g, '\n')}})()`)}`;
}
