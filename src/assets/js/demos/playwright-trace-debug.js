import { wireToggleDemo } from './_demo-utils.js';

function renderBroken(vp) {
  vp.innerHTML = `
    <div class="dk-p-14-16">
      <p class="dk-fs-11 dk-faint dk-m-b10">✗ CI log. This is the entire failure record.</p>
      <div class="dk-bg-surface-2 dk-r-6 dk-p-12-14 dk-ff-ui-monospace-monospace dk-fs-12 dk-lh-16 dk-ink">
        <div class="dk-bad">1) checkout.spec.ts:47:9 › completes checkout with saved card</div>
        <div class="dk-faint dk-mt-6">Error: Timed out 5000ms waiting for expect(locator).toBeVisible()</div>
        <div class="dk-faint">Locator: getByRole('heading', { name: 'Order confirmed' })</div>
        <div class="dk-faint">Expected: visible, Received: &lt;element(s) not found&gt;</div>
        <div class="dk-faint dk-mt-6">at checkout.spec.ts:47:26</div>
        <div class="dk-faint">1 failed, 23 passed (1.4m)</div>
      </div>
      <p class="dk-fs-12 dk-muted dk-m-t12">Was it a crash? A redirect? An overlay? Slow render? Nothing here tells you, and it passes every time you re-run it locally.</p>
    </div>`;
}

function renderFixed(vp) {
  vp.innerHTML = `
    <div class="dk-p-14-16">
      <p class="dk-fs-11 dk-faint dk-m-b10">✓ Trace viewer. Same failure, full timeline.</p>
      <div class="dk-flex dk-gap-6 dk-mb-10 dk-wrap">
        <button type="button" class="pw-tab" data-tab="dom" style="padding:5px 11px;border-radius:6px;border:1px solid var(--casebook-border);background:var(--casebook-surface-2);color:var(--casebook-ink);font-size:11px;cursor:pointer;">DOM snapshot</button>
        <button type="button" class="pw-tab" data-tab="net" style="padding:5px 11px;border-radius:6px;border:1px solid var(--casebook-border);background:transparent;color:var(--casebook-ink-muted);font-size:11px;cursor:pointer;">Network</button>
        <button type="button" class="pw-tab" data-tab="console" style="padding:5px 11px;border-radius:6px;border:1px solid var(--casebook-border);background:transparent;color:var(--casebook-ink-muted);font-size:11px;cursor:pointer;">Console</button>
      </div>
      <div class="dk-min-h-150 dk-bg-surface-2 dk-r-6 dk-p-12-14 dk-fs-12" id="pw-tab-body"></div>
    </div>`;

  const tabs = vp.querySelectorAll('.pw-tab');
  const body = vp.querySelector('#pw-tab-body');

  const panels = {
    dom: `
      <p class="dk-m-b8 dk-ink dk-fw-600">Snapshot at click attempt, action #14</p>
      <div class="dk-border-1-dashed-accent dk-r-6 dk-p-10 dk-relative dk-bg">
        <div class="dk-bg-surface-2 dk-warn dk-fs-11 dk-p-6-10 dk-r-4 dk-mb-8">🍪 We use cookies, <u>Accept</u></div>
        <div class="dk-no-pointer">
          <div class="dk-fs-12 dk-muted">Order summary, $84.20</div>
          <button style="margin-top:8px;padding:6px 12px;font-size:11px;border-radius:5px;border:1px dashed var(--casebook-border-2);background:var(--casebook-surface-2);color:var(--casebook-ink-muted);">Place order</button>
        </div>
        <div class="dk-absolute dk-top-4 dk-right-6 dk-fs-11 dk-bad">↖ click landed here, not on the button</div>
      </div>
      <p class="dk-m-t10 dk-muted">Root cause: the consent banner rendered on top of the order button and ate the click. Never appears in the log line.</p>`,
    net: `
      <p class="dk-m-b8 dk-ink dk-fw-600">Requests around the failure</p>
      <div class="dk-ff-ui-monospace-monospace dk-fs-11 dk-lh-1-8 dk-muted">
        <div>GET /api/cart · 200 · 41ms</div>
        <div class="dk-warn">GET /consent/banner.js · 200 · <strong>612ms</strong> (usual: ~270ms)</div>
        <div>POST /api/checkout/init · 200 · 88ms</div>
      </div>
      <p class="dk-m-t10 dk-muted">The consent script loaded 340ms slower than usual on this run. Just slow enough for the banner to still be sliding in when the click fired.</p>`,
    console: `
      <p class="dk-m-b8 dk-ink dk-fw-600">Console output</p>
      <div class="dk-ff-ui-monospace-monospace dk-fs-11 dk-lh-1-8 dk-muted">
        <div>[consent-sdk] banner mounted</div>
        <div class="dk-bad">[app] click event target: DIV.consent-banner__accept (expected BUTTON#place-order)</div>
      </div>`,
  };

  function show(tab) {
    body.innerHTML = panels[tab];
    tabs.forEach((t) => {
      const active = t.dataset.tab === tab;
      t.style.background = active ? 'var(--casebook-surface-2)' : 'transparent';
      t.style.color = active ? 'var(--casebook-ink)' : 'var(--casebook-ink-muted)';
    });
  }

  tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));
  show('dom');
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken,
    renderFixed,
  });
}
