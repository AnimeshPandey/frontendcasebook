import { wireToggleDemo } from './_demo-utils.js';

function renderBroken(vp) {
  let dark = false;
  let cardCount = 2;
  const missingCards = new Set(); // indices where the override was "forgotten"

  vp.innerHTML = `
    <div class="dk-p-14-16">
      <p class="dk-fs-11 dk-faint dk-m-b10">✗ Hardcoded colors + one dark-mode override rule per component.</p>
      <div class="dk-flex dk-gap-8 dk-mb-10">
        <button class="dk-btn" type="button" id="dmt-broken-theme">🌙 Toggle dark mode</button>
        <button class="dk-btn" type="button" id="dmt-broken-add">+ Add card</button>
      </div>
      <div id="dmt-broken-cards"></div>
      <p class="dk-fs-11 dk-faint dk-m-t8" id="dmt-broken-status">2 override rules written so far.</p>
    </div>`;

  const cardsEl = vp.querySelector('#dmt-broken-cards');
  const status = vp.querySelector('#dmt-broken-status');

  function render() {
    let html = '';
    for (let i = 0; i < cardCount; i++) {
      // Every 3rd card added "forgets" the override — the realistic failure mode:
      // someone adds a component and doesn't know/remember it needs its own dark rule.
      const forgotten = i >= 2 && (i - 2) % 3 === 0;
      if (forgotten) missingCards.add(i);
      const bg = dark && !forgotten ? '#1e1e1e' : 'var(--white)';
      const border = dark && !forgotten ? '#3a3a3a' : '#e2e2e2';
      const ink = dark && !forgotten ? '#ececec' : 'var(--black)';
      html += `<div class="dk-r-8 dk-p-10-12 dk-fs-12 dk-mb-6" style="background:${bg};border:1px solid ${border};color:${ink};">
        Card ${i + 1}${forgotten ? ' <span class="dk-c-mock-red-700 dk-fw-600">. Override missing, still light!</span>' : ''}
      </div>`;
    }
    cardsEl.innerHTML = html;
    const missing = [...missingCards].filter((i) => i < cardCount).length;
    status.textContent = `${cardCount} override rule(s) needed. ${missing ? missing + ' component(s) never got one: still broken in dark mode.' : ''}`;
  }

  vp.querySelector('#dmt-broken-theme').addEventListener('click', () => { dark = !dark; render(); });
  vp.querySelector('#dmt-broken-add').addEventListener('click', () => { cardCount++; render(); });

  render();
}

function renderFixed(vp) {
  let dark = false;
  let cardCount = 2;

  vp.innerHTML = `
    <div style="padding:14px 16px;--dmt-surface:var(--white);--dmt-border:#e2e2e2;--dmt-ink:var(--black);">
      <p class="dk-fs-11 dk-faint dk-m-b10">✓ Every card references the same tokens, redefined once at the root.</p>
      <div class="dk-flex dk-gap-8 dk-mb-10">
        <button class="dk-btn" type="button" id="dmt-fixed-theme">🌙 Toggle dark mode</button>
        <button class="dk-btn" type="button" id="dmt-fixed-add">+ Add card</button>
      </div>
      <div id="dmt-fixed-root" style="--dmt-surface:var(--white);--dmt-border:#e2e2e2;--dmt-ink:var(--black);">
        <div id="dmt-fixed-cards"></div>
      </div>
      <p class="dk-fs-11 dk-faint dk-m-t8" id="dmt-fixed-status">1 token block, redefined once. New cards theme automatically.</p>
    </div>`;

  const rootEl = vp.querySelector('#dmt-fixed-root');
  const cardsEl = vp.querySelector('#dmt-fixed-cards');
  const status = vp.querySelector('#dmt-fixed-status');

  function applyTheme() {
    if (dark) {
      rootEl.style.setProperty('--dmt-surface', '#1e1e1e');
      rootEl.style.setProperty('--dmt-border', '#3a3a3a');
      rootEl.style.setProperty('--dmt-ink', '#ececec');
    } else {
      rootEl.style.setProperty('--dmt-surface', 'var(--white)');
      rootEl.style.setProperty('--dmt-border', '#e2e2e2');
      rootEl.style.setProperty('--dmt-ink', 'var(--black)');
    }
  }

  function render() {
    let html = '';
    for (let i = 0; i < cardCount; i++) {
      html += `<div class="dk-bg-dmt-surface dk-border-1-solid-dmt-border dk-c-dmt-ink dk-r-8 dk-p-10-12 dk-fs-12 dk-mb-6">Card ${i + 1}</div>`;
    }
    cardsEl.innerHTML = html;
    status.textContent = `1 token block, redefined once. ${cardCount} card(s) all themed correctly: zero component code changed.`;
  }

  vp.querySelector('#dmt-fixed-theme').addEventListener('click', () => { dark = !dark; applyTheme(); });
  vp.querySelector('#dmt-fixed-add').addEventListener('click', () => { cardCount++; render(); });

  applyTheme();
  render();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken,
    renderFixed,
  });
}
