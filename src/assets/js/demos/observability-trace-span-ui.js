import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const WARN = 'color-mix(in srgb, #B7791F 65%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const SPANS = [
  { id: 'run', name: 'agent.run', start: 0, end: 9200, depth: 0 },
  { id: 'plan', name: 'llm.plan', start: 0, end: 700, depth: 1 },
  { id: 'order', name: 'tool.get_order', start: 700, end: 1100, depth: 1 },
  { id: 'search', name: 'tool.search_docs', start: 700, end: 7900, depth: 1 },
  { id: 'try1', name: 'GET /search → 429', start: 700, end: 1000, depth: 2 },
  { id: 'wait', name: 'retry.backoff', start: 1000, end: 7000, depth: 2 },
  { id: 'try2', name: 'GET /search → 200', start: 7000, end: 7900, depth: 2 },
  { id: 'answer', name: 'llm.answer', start: 7900, end: 9200, depth: 1 },
];
const TOTAL = 9200;
const clock = (ms) => `14:02:${String(7 + Math.floor(ms / 1000)).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;

function flatLog() {
  const lines = [];
  for (const s of SPANS) {
    lines.push([s.start, s.id, `start ${s.name}`]);
    lines.push([s.end, s.id, `end ${s.name}`]);
  }
  for (let t = 7950; t < 9200; t += 160) lines.push([t, 'answer', 'stream chunk received']);
  for (let t = 100; t < 700; t += 150) lines.push([t, 'plan', 'stream chunk received']);
  lines.push([1000, 'wait', 'retry scheduled']);
  return lines.sort((a, b) => a[0] - b[0]);
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const row = 'display:block;width:100%;text-align:start;font:inherit;background:none;border:0;color:inherit;cursor:pointer;padding:2px 0;min-height:24px;';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;"><strong>Your task:</strong> an agent run took 9.2 s. Press Start, then click the step that made it slow.</p>
    <button type="button" data-start style="${BTN}font-weight:600;margin-top:8px;">Start</button>
    <div data-panel style="margin-top:8px;font-size:11.5px;font-family:var(--casebook-mono, monospace);border:1px solid var(--casebook-border);border-radius:8px;padding:6px;max-height:230px;overflow:auto;">${fixed
      ? `<div style="font-size:11px;margin-bottom:4px;">trace 4bf92f35 · ${TOTAL / 1000} s</div>${SPANS.map((s) => `<button type="button" data-pick="${s.id}" style="${row}"><span style="display:block;padding-inline-start:${s.depth * 10}px;">${s.name} <span style="opacity:.75;">${((s.end - s.start) / 1000).toFixed(1)} s</span></span><span aria-hidden="true" style="display:block;height:6px;margin-inline-start:${(s.start / TOTAL) * 100}%;width:${Math.max(1, ((s.end - s.start) / TOTAL) * 100)}%;background:${s.end - s.start > 4000 ? BAD : 'var(--casebook-accent)'};border-radius:3px;"></span></button>`).join('')}`
      : flatLog().map(([t, id, text]) => `<button type="button" data-pick="${id}" style="${row}">${clock(t)} ${text}</button>`).join('')}</div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  let t0 = 0;
  $('[data-start]').addEventListener('click', () => { t0 = performance.now(); $('[data-out]').textContent = 'Timer started.'; });
  vp.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.pick;
    const time = t0 ? `${((performance.now() - t0) / 1000).toFixed(1)} s` : 'no timer (press Start first)';
    const verdict = id === 'wait'
      ? `<strong style="color:${OK};">Right:</strong> a 429 from the search API led to a 6.0 s retry backoff inside tool.search_docs.`
      : id === 'search' || id === 'try1'
        ? `<strong style="color:${WARN};">Close:</strong> the time went to the 6.0 s retry backoff inside tool.search_docs, after its first request got a 429.`
        : `<strong style="color:${BAD};">Not this one.</strong> ${SPANS.find((s) => s.id === id).name} took ${((SPANS.find((s) => s.id === id).end - SPANS.find((s) => s.id === id).start) / 1000).toFixed(1)} s.`;
    $('[data-out]').innerHTML = `${verdict} Time: ${time}.`;
  }));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
