/**
 * demos/flex-min-width-zero.js
 * Export: initDemo(root, { demoType })
 * Broken: flex cards use the min-width: auto default — a long filename overflows the row.
 * Fixed:  min-width: 0 on the cards lets them shrink; the filename truncates with an ellipsis.
 */
import { wireToggleDemo } from '../demos/_demo-utils.js';

const LONG_FILENAME = 'quarterly-financial-report-2026-final-v3-reviewed.xlsx';

function cardStyle(minWidthZero) {
  return `
    flex: 1;
    ${minWidthZero ? 'min-width: 0;' : ''}
    border: 1px solid var(--casebook-border);
    border-radius: 8px;
    padding: 10px 12px;
    background: var(--casebook-bg);
    font-size: 12px;
  `;
}

function labelStyle(minWidthZero) {
  return minWidthZero
    ? 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block;'
    : 'white-space: nowrap; display: block;';
}

function render(viewport, minWidthZero) {
  viewport.innerHTML = `
    <div class="dk-border-1-dashed-border-strong-border dk-r-8 dk-p-10 dk-overflow-x-auto" ${minWidthZero ? '' : 'tabindex="0" role="region" aria-label="File row"'}>
      <div class="dk-flex dk-gap-10" style="${minWidthZero ? '':'width: max-content;'};">
        <div style="${cardStyle(minWidthZero)}">
          <strong style="${labelStyle(minWidthZero)}">Card 1</strong>
          <span class="dk-faint">Short label</span>
        </div>
        <div style="${cardStyle(minWidthZero)}">
          <strong style="${labelStyle(minWidthZero)}">${LONG_FILENAME}</strong>
          <span class="dk-faint">Long, unbreakable content</span>
        </div>
        <div style="${cardStyle(minWidthZero)}">
          <strong style="${labelStyle(minWidthZero)}">Card 3</strong>
          <span class="dk-faint">Short label</span>
        </div>
      </div>
    </div>
    <p class="dk-fs-11 dk-faint dk-m-t8">
      ${minWidthZero ? 'Row stays within its container, the filename truncates.' : 'Row overflows its container, scroll to see the full width.'}
    </p>
  `;
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken(viewport) { render(viewport, false); },
    renderFixed(viewport) { render(viewport, true); },
    defaultState: 'fixed',
  });
}
