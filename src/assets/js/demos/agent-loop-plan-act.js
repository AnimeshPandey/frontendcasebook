import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const MAX_STEPS = 10;
const STEPS = [
  ['Plan', 'Run the checkout tests to see the failure.', 500],
  ['Act', 'npm test checkout', 1400],
  ['Observe', "1 failed: expected 'Pay £38', got 'Pay £NaN'", 200],
  ['Plan', 'The total is NaN. Read how it is calculated.', 500],
  ['Act', 'read src/cart/total.js', 600],
  ['Observe', 'items.reduce((sum, i) => sum + i.price * i.qty) has no starting value', 200],
  ['Plan', 'Start the sum at 0.', 400],
  ['Act', 'edit src/cart/total.js (1 line)', 600],
  ['Act', 'npm test checkout', 1400],
  ['Observe', '12 passed', 200],
];
const ANSWER = 'Fixed: the cart total started from the first item object, so the sum was NaN. It now starts at 0, and all 12 checkout tests pass.';
const COLOR = { Plan: 'var(--casebook-ink)', Act: 'var(--casebook-accent)', Observe: OK };

function setup(vp, mode) {
  vp._run = Symbol();
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">You ask a coding agent: "Why is the checkout test failing?"</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
      <button type="button" data-play style="${BTN}font-weight:600;">Run the agent</button>
      ${fixed ? `<button type="button" data-stop disabled style="${BTN}">Stop</button>` : ''}
    </div>
    <div data-status style="margin-top:8px;font-size:13px;min-height:20px;"></div>
    <ol data-steps style="margin:4px 0 0;padding-inline-start:22px;font-size:12.5px;line-height:1.6;"></ol>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);

  $('[data-play]').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    const run = (vp._run = Symbol());
    const ctrl = new AbortController();
    const stop = $('[data-stop]');
    if (stop) { stop.disabled = false; stop.onclick = () => ctrl.abort(); }
    const t0 = performance.now();
    const secs = () => ((performance.now() - t0) / 1000).toFixed(1);
    const live = () => vp._run === run && !ctrl.signal.aborted;
    let firstSeen = null;
    let spin = 0;
    const ticker = setInterval(() => {
      if (vp._run !== run) { clearInterval(ticker); return; }
      if (!fixed) $('[data-status]').textContent = `${PRM ? '…' : '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'[spin++ % 10]} Thinking… ${secs()} s`;
    }, 100);
    let done = 0;
    for (const [kind, text, ms] of STEPS) {
      if (fixed) $('[data-status]').textContent = `Step ${done + 1} of at most ${MAX_STEPS} · ${secs()} s`;
      await new Promise((ok) => { const t = setTimeout(ok, ms); ctrl.signal.addEventListener('abort', () => { clearTimeout(t); ok(); }, { once: true }); });
      if (!live()) break;
      done += 1;
      if (fixed) {
        firstSeen ??= secs();
        $('[data-steps]').insertAdjacentHTML('beforeend', `<li><strong style="color:${COLOR[kind]};">${kind}:</strong> <code style="white-space:normal;">${text}</code></li>`);
      }
    }
    clearInterval(ticker);
    if (vp._run !== run) return;
    if (stop) stop.disabled = true;
    if (ctrl.signal.aborted) {
      $('[data-status]').textContent = `Stopped at ${secs()} s.`;
      $('[data-out]').innerHTML = `<strong style="color:${OK};">Stopped after ${done} steps.</strong> Nothing else ran${STEPS.slice(0, done).some(([k, t]) => k === 'Act' && t.startsWith('edit')) ? ', and the one edit it made is listed above' : ', and no files were changed'}.`;
      return;
    }
    $('[data-status]').textContent = `Done in ${secs()} s.`;
    $('[data-out]').innerHTML = fixed
      ? `${ANSWER}<br><strong style="color:${OK};">The first step showed at ${firstSeen} s.</strong> You saw all ${done} steps as they ran, including the file edit, and could have stopped at any point.`
      : `${ANSWER}<br><strong style="color:${BAD};">You watched a spinner for ${secs()} s.</strong> The agent ran ${done} steps you never saw, including editing src/cart/total.js, and there was no way to stop it.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
