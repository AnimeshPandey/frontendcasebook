import { wireToggleDemo } from './_demo-utils.js';

const SOURCE_LINES = [
  { code: 'function formatPrice(cents) {', kind: 'ctx' },
  { code: "  if (cents == null) return '';", kind: 'removed' },
  { code: '  return `$${(cents / 100).toFixed(2)}`;', kind: 'ctx' },
  { code: '}', kind: 'ctx' },
];

function renderBroken(vp) {
  vp.innerHTML = `
    <p class="dk-fs-12 dk-faint dk-m-b10">
      Suggestion applied straight to the file: no diff, no confirmation.
    </p>
    <pre class="dk-fs-12 dk-bg-surface-2 dk-border dk-r-6 dk-p-10 dk-m-b12 dk-overflow-x-auto"><code>function formatPrice(cents) {
  return \`$\${(cents / 100).toFixed(2)}\`;
}</code></pre>
    <div class="dk-flex dk-gap-8 dk-items-center dk-mb-10">
      <button id="cbk-diff-run" style="padding:7px 14px;background:var(--casebook-accent);color:var(--casebook-accent-contrast);border:none;border-radius:6px;font-size:12px;cursor:pointer;">Render price while still loading</button>
    </div>
    <div class="dk-fs-13 dk-p-8-10 dk-bg-surface-2 dk-border dk-r-6 dk-min-h-20" id="cbk-diff-result">Price: <span id="cbk-diff-price">—</span></div>
  `;
  vp.querySelector('#cbk-diff-run').addEventListener('click', () => {
    const cents = null; // still loading
    const price = cents == null ? undefined : (cents / 100).toFixed(2);
    vp.querySelector('#cbk-diff-price').textContent = '$' + price; // "$undefined", the real bug
    vp.querySelector('#cbk-diff-result').style.color = 'var(--casebook-critical)'; vp.querySelector('#cbk-diff-result').dataset.mark = 'bad';
  });
}

function renderFixed(vp) {
  let decided = null;

  function renderDiff() {
    const lines = SOURCE_LINES.map((l) => {
      const bg = l.kind === 'removed' && decided !== 'accepted'
        ? 'background:rgba(178,59,59,0.12);text-decoration:line-through;color:var(--casebook-critical);'
        : '';
      const marker = l.kind === 'removed' ? (decided === 'accepted' ? '  ' : '- ') : '  ';
      return `<div style="${bg}padding:1px 4px;">${marker}${l.code}</div>`;
    }).join('');
    return `<pre class="dk-fs-12 dk-bg-surface-2 dk-border dk-r-6 dk-p-10 dk-m-b12 dk-overflow-x-auto dk-mono"><code>${lines}</code></pre>`;
  }

  function render() {
    vp.innerHTML = `
      <p class="dk-fs-12 dk-faint dk-m-b10">
        Suggestion proposes a diff: nothing merges until you decide.
      </p>
      ${renderDiff()}
      <div class="dk-flex dk-gap-8 dk-items-center dk-mb-10">
        <button id="cbk-diff-reject" style="padding:7px 14px;background:var(--casebook-surface);color:var(--casebook-ink);border:1px solid var(--casebook-border);border-radius:6px;font-size:12px;cursor:pointer;" ${decided ? 'disabled' : ''}>Reject (keep the guard)</button>
        <button id="cbk-diff-accept" style="padding:7px 14px;background:var(--casebook-accent);color:var(--casebook-accent-contrast);border:none;border-radius:6px;font-size:12px;cursor:pointer;" ${decided ? 'disabled' : ''}>Accept</button>
      </div>
      <div class="dk-fs-13 dk-p-8-10 dk-bg-surface-2 dk-border dk-r-6 dk-min-h-20" id="cbk-diff-result">
        ${decided === 'accepted' ? 'Accepted: guard removed. Price while loading: <strong class="dk-bad">$undefined</strong>' : decided === 'rejected' ? 'Rejected: guard kept. Price while loading: <strong>—</strong>' : 'Waiting for a decision…'}
      </div>
    `;
    vp.querySelector('#cbk-diff-accept').addEventListener('click', () => { decided = 'accepted'; render(); });
    vp.querySelector('#cbk-diff-reject').addEventListener('click', () => { decided = 'rejected'; render(); });
  }

  render();
}

export function initDemo(root) {
  wireToggleDemo(root, { renderBroken, renderFixed });
}
