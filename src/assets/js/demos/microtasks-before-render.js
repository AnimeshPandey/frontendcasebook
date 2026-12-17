const RUNS = 3;
const BLOCK_MS = 200;
const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const WAIT = 'color-mix(in srgb, #9A7A1A 70%, var(--casebook-ink))';
const APPROACHES = [
  ['await Promise.resolve()', () => Promise.resolve()],
  ['await setTimeout(0)', () => new Promise((r) => setTimeout(r, 0))],
  ['await afterNextPaint()', () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))],
];

const block = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  if (!host) return;
  host.innerHTML = `
    <div style="margin-top:14px;font-size:13px;color:var(--casebook-ink);">
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
        <button type="button" data-run style="padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);">Run all three</button>
        <span data-label style="display:inline-block;min-width:9em;padding:5px 10px;border-radius:6px;border:1px dashed var(--casebook-border);font-family:var(--casebook-mono,monospace);font-size:12.5px;">Idle</span>
      </div>
      <div role="region" tabindex="0" aria-label="Results by wait used" style="overflow-x:auto;margin-top:10px;">
        <table style="width:100%;min-width:420px;border-collapse:collapse;font-size:12.5px;">
          <caption style="text-align:left;color:var(--casebook-ink-muted);padding-bottom:6px;">Runs where a frame started before the ${BLOCK_MS} ms of work, out of ${RUNS}</caption>
          <thead><tr style="text-align:left;border-bottom:1px solid var(--casebook-border);"><th scope="col" style="padding:6px 8px 6px 0;">Wait used</th><th scope="col" style="padding:6px 8px;">Label painted first</th></tr></thead>
          <tbody data-rows>${APPROACHES.map(([name]) => `<tr style="border-bottom:1px solid var(--casebook-border);"><td style="padding:7px 8px 7px 0;"><code>${name}</code></td><td data-cell style="padding:7px 8px;color:var(--casebook-ink-muted);">Not run</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <p data-summary role="status" style="margin:8px 0 0;"></p>
    </div>`;

  const btn = host.querySelector('[data-run]');
  const label = host.querySelector('[data-label]');
  const cells = [...host.querySelectorAll('[data-cell]')];
  const summary = host.querySelector('[data-summary]');

  const once = async (wait) => {
    label.textContent = 'Preparing…';
    let frame = false;
    const id = requestAnimationFrame(() => { frame = true; });
    await wait();
    const painted = frame;
    cancelAnimationFrame(id);
    block(BLOCK_MS);
    label.textContent = 'Done';
    await pause(120);
    return painted;
  };

  btn.addEventListener('click', async () => {
    btn.disabled = true;
    summary.textContent = 'Running…';
    cells.forEach((c) => { c.textContent = '…'; c.style.color = 'var(--casebook-ink-muted)'; });
    for (const [i, [, wait]] of APPROACHES.entries()) {
      let painted = 0;
      for (let n = 0; n < RUNS; n++) painted += await once(wait);
      cells[i].textContent = `${painted} of ${RUNS}`;
      cells[i].style.color = painted === RUNS ? OK : painted ? WAIT : BAD;
      cells[i].style.fontWeight = '600';
    }
    label.textContent = 'Idle';
    summary.textContent = 'Finished. A resolved promise never lets a frame in; waiting for the next frame always does.';
    btn.disabled = false;
  });
}
