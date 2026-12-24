/**
 * demos/alt-text-decorative.js
 * Export: initDemo(root, { demoType })
 * demoType "toggle": simulates a screen reader's linear pass over a mini
 * page containing a decorative banner image and a data chart image,
 * comparing what actually gets announced when the banner has no alt
 * attribute and the chart is mistakenly marked alt="" (broken) against
 * the banner correctly marked alt="" and the chart given real descriptive
 * alt text (fixed).
 */
import { wireToggleDemo } from './_demo-utils.js';

function shell(bannerMarkup, chartMarkup) {
  return `
    <div class="dk-flex dk-col dk-gap-8 dk-mb-10">
      <div class="dk-border dk-r-8 dk-p-8-10 dk-fs-11-5 dk-bg-surface-2">
        <strong>Banner:</strong> <code class="dk-mono">${bannerMarkup}</code>
      </div>
      <div class="dk-border dk-r-8 dk-p-8-10 dk-fs-11-5 dk-bg-surface-2">
        <strong>Chart:</strong> <code class="dk-mono">${chartMarkup}</code>
      </div>
    </div>
    <button class="dk-btn dk-btn--primary dk-mb-10" id="cbk-alt-run">Run screen reader pass</button>
    <button class="dk-btn dk-mb-10 dk-ml-8" id="cbk-alt-reset">Reset</button>
    <div class="dk-fs-11-5 dk-mono dk-faint dk-p-8-10 dk-bg-surface-2 dk-border dk-r-6 dk-min-h-110 dk-pre-line" id="cbk-alt-log">Click "Run screen reader pass" to simulate the announcement.</div>
  `;
}

function setupBroken(vp) {
  vp.innerHTML = shell('&lt;img src="hero-banner-final-v3.jpg"&gt; (no alt attribute)', '&lt;img src="q3-revenue.png" alt=""&gt;');
  const log = vp.querySelector('#cbk-alt-log');
  const lines = [];
  const push = (l) => { lines.push(l); log.textContent = lines.join('\n'); };

  vp.querySelector('#cbk-alt-run').addEventListener('click', () => {
    lines.length = 0;
    push('[screen reader] entering page, reading top to bottom…');
    push('[banner] no alt attribute: falling back to filename');
    push('  announced: "Image, hero-banner-final-v3 dot j p g"');
    push('[chart] alt="": marked as decorative, skipping');
    push('  announced: (nothing)');
    push('RESULT: ✗ decorative graphic announced as noise, real chart data never reaches the user');
  });
  vp.querySelector('#cbk-alt-reset').addEventListener('click', () => {
    lines.length = 0;
    log.textContent = 'Click "Run screen reader pass" to simulate the announcement.';
  });
}

function setupFixed(vp) {
  vp.innerHTML = shell('&lt;img src="hero-banner-final-v3.jpg" alt=""&gt;', '&lt;img src="q3-revenue.png" alt="Bar chart: Q3 revenue grew 18% year over year, driven by enterprise plan upgrades"&gt;');
  const log = vp.querySelector('#cbk-alt-log');
  const lines = [];
  const push = (l) => { lines.push(l); log.textContent = lines.join('\n'); };

  vp.querySelector('#cbk-alt-run').addEventListener('click', () => {
    lines.length = 0;
    push('[screen reader] entering page, reading top to bottom…');
    push('[banner] alt="": marked as decorative, skipping');
    push('  announced: (nothing)');
    push('[chart] alt="Bar chart: Q3 revenue grew 18%…". Real content');
    push('  announced: "Bar chart. Q3 revenue grew 18% year over year, driven by enterprise plan upgrades."');
    push('RESULT: ✓ decorative noise silenced, real chart data reaches the user');
  });
  vp.querySelector('#cbk-alt-reset').addEventListener('click', () => {
    lines.length = 0;
    log.textContent = 'Click "Run screen reader pass" to simulate the announcement.';
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setupBroken(vp),
    renderFixed: (vp) => setupFixed(vp),
  });
}
