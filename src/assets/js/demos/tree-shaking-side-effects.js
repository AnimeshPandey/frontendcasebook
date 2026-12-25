import { wireToggleDemo } from './_demo-utils.js';

const FILES = [
  { name: 'debounce.js', used: true, size: 1.2 },
  { name: 'throttle.js', used: false, size: 1.4 },
  { name: 'deepClone.js', used: false, size: 3.1 },
  { name: 'formatDate.js', used: false, size: 2.8 },
  { name: 'groupBy.js', used: false, size: 1.9 },
  { name: 'memoize.js', used: false, size: 2.2 },
  { name: '...34 more files', used: false, size: 68.4 },
];

function render(vp, sideEffectsFalse) {
  const kept = sideEffectsFalse ? FILES.filter(f => f.used) : FILES;
  const total = kept.reduce((sum, f) => sum + f.size, 0);
  const rows = kept
    .map(f => `<div class="dk-flex dk-between dk-p-2-0" style="${f.used ? 'color:var(--casebook-ink);' : 'color:var(--casebook-ink-faint);'};">
      <span>${f.used ? '✓' : '○'} ${f.name}${f.used ? ' (imported)' : ''}</span>
      <span>${f.size.toFixed(1)} KB</span>
    </div>`)
    .join('');

  vp.innerHTML = `
    <p class="dk-fs-12 dk-faint dk-m-b10">
      import { debounce } from 'utils-lib': ${sideEffectsFalse ? 'package.json has "sideEffects": false' : 'package.json has no sideEffects field'}
    </p>
    <div class="dk-fs-12 dk-mono dk-p-10-12 dk-bg-surface-2 dk-border dk-r-6">
      ${rows}
      <div class="dk-border-t dk-mt-8 dk-p-t-8 dk-flex dk-between dk-fw-600 dk-ink">
        <span>Bundled</span>
        <span>${total.toFixed(1)} KB</span>
      </div>
    </div>
  `;
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: vp => render(vp, false),
    renderFixed: vp => render(vp, true),
  });
}
