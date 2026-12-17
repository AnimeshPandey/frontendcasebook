import { wireToggleDemo } from './_demo-utils.js';

const COLORS = { passed: '#2B8044', failed: '#CC4B3C', flaky: '#8A6D14' };
const ICON = { passed: '✓', failed: '✕', flaky: '!' };
const LABEL = { passed: 'Passed', failed: 'Failed', flaky: 'Flaky' };
const CHECKS = [['Unit tests', 'passed'], ['Type check', 'passed'], ['E2E checkout', 'failed'], ['Visual diff', 'flaky'], ['Lint', 'passed']];
// Machado, Oliveira & Fernandes (2009), deuteranopia, severity 1.0
const DEUTAN = '0.367322 0.860646 -0.227968 0 0  0.280085 0.672501 0.047413 0 0  -0.011820 0.042940 0.968881 0 0  0 0 0 1 0';
const VIEWS = { normal: 'none', deutan: 'url(#cbk-ccna-deutan)', gray: 'grayscale(1)' };

let view = 'normal';

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi + 0.05) / (lo + 0.05)).toFixed(2);
}

function status(kind, fixed) {
  const c = COLORS[kind];
  return fixed
    ? `<span style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:${c};"><span aria-hidden="true" style="display:inline-grid;place-items:center;width:18px;height:18px;border-radius:50%;background:${c};color:#fff;font-size:11px;">${ICON[kind]}</span>${LABEL[kind]}</span>`
    : `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${c};"></span>`;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
      <filter id="cbk-ccna-deutan"><feColorMatrix type="matrix" values="${DEUTAN}"/></filter>
    </svg>
    <div role="group" aria-label="View as" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;align-items:center;">
      <span style="font-size:12px;color:var(--casebook-ink-muted);margin-right:4px;">View as</span>
      ${[['normal', 'Typical vision'], ['deutan', 'Red-green color blindness'], ['gray', 'Grayscale']].map(([k, l]) =>
        `<button type="button" class="case-demo__btn" data-view="${k}" aria-pressed="${view === k}">${l}</button>`).join('')}
    </div>
    <div id="cbk-ccna-stage" style="background:#FFFFFF;color:#1C1714;border:1px solid var(--casebook-border);border-radius:10px;padding:14px;filter:${VIEWS[view]};">
      <p style="margin:0 0 8px;font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#5C4F47;">Checks on PR #482</p>
      <ul style="list-style:none;margin:0 0 14px;padding:0;">${CHECKS.map(([name, kind]) => `
        <li style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid #EEE9E1;font-size:13.5px;">
          <span>${name}</span>${status(kind, fixed)}</li>`).join('')}</ul>
      <label for="cbk-ccna-email" style="display:block;font-size:12.5px;font-weight:600;margin-bottom:4px;">Work email</label>
      <input id="cbk-ccna-email" type="email" value="sam@" ${fixed ? 'aria-invalid="true" aria-describedby="cbk-ccna-err"' : ''}
        style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;font-size:14px;border:2px solid ${COLORS.failed};background:#fff;color:#1C1714;">
      ${fixed ? `<p id="cbk-ccna-err" style="margin:6px 0 0;font-size:12.5px;font-weight:600;color:${COLORS.failed};">✕ Enter a full email address, like sam@example.com</p>` : ''}
      <label for="cbk-ccna-name" style="display:block;font-size:12.5px;font-weight:600;margin:12px 0 4px;">Full name</label>
      <input id="cbk-ccna-name" type="text" value="Sam Rivera"
        style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;font-size:14px;border:2px solid ${COLORS.passed};background:#fff;color:#1C1714;">
    </div>
    <p style="margin:10px 0 0;font-size:12px;font-family:var(--casebook-mono,monospace);color:var(--casebook-ink-muted);">
      vs white: failed ${ratio(COLORS.failed, '#FFFFFF')}:1 · passed ${ratio(COLORS.passed, '#FFFFFF')}:1 · flaky ${ratio(COLORS.flaky, '#FFFFFF')}:1<br>
      failed vs passed: <strong style="color:color-mix(in srgb, ${COLORS.failed} 70%, var(--casebook-ink));">${ratio(COLORS.failed, COLORS.passed)}:1</strong>
    </p>`;

  vp.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
    view = b.dataset.view;
    vp.querySelector('#cbk-ccna-stage').style.filter = VIEWS[view];
    vp.querySelectorAll('[data-view]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
  }));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
