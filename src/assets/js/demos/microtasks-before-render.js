const RUNS = 3;
const BLOCK_MS = 200;
const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const WAIT = 'var(--casebook-warn)';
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
    <div class="dk-mt-14 dk-fs-13 dk-ink">
      <div class="dk-flex dk-wrap dk-gap-10 dk-items-center">
        <button type="button" data-run style="padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);">Run all three</button>
        <span class="dk-inline-block dk-min-w-9em dk-p-5-10 dk-r-6 dk-border-dashed dk-mono dk-fs-12-5" data-label>Idle</span>
      </div>
      <div class="dk-overflow-x-auto dk-mt-10" role="region" tabindex="0" aria-label="Results by wait used">
        <table class="dk-w-full dk-min-w-420 dk-collapse dk-fs-12-5">
          <caption class="dk-text-left dk-muted dk-p-b-6">Runs where a frame started before the ${BLOCK_MS} ms of work, out of ${RUNS}</caption>
          <thead><tr class="dk-text-left dk-border-b"><th class="dk-p-6-8-6-0" scope="col">Wait used</th><th class="dk-p-6-8" scope="col">Label painted first</th></tr></thead>
          <tbody data-rows>${APPROACHES.map(([name]) => `<tr class="dk-border-b"><td class="dk-p-7-8-7-0"><code>${name}</code></td><td class="dk-p-7-8 dk-muted" data-cell>Not run</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <p class="dk-m-t8" data-summary role="status"></p>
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
    cells.forEach((c) => { c.textContent = '…'; c.style.color = 'var(--casebook-ink-muted)'; delete c.dataset.mark; });
    for (const [i, [, wait]] of APPROACHES.entries()) {
      let painted = 0;
      for (let n = 0; n < RUNS; n++) painted += await once(wait);
      cells[i].textContent = `${painted} of ${RUNS}`;
      cells[i].style.color = painted === RUNS ? OK : painted ? WAIT : BAD; cells[i].dataset.mark = painted === RUNS ? 'ok' : painted ? 'warn' : 'bad';
      cells[i].style.fontWeight = '600';
    }
    label.textContent = 'Idle';
    summary.textContent = 'Finished. A resolved promise never lets a frame in; waiting for the next frame always does.';
    btn.disabled = false;
  });
}
