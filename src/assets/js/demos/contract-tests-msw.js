// Runs both test strategies against the same API change; the schema check stands in for Zod.

const FIXTURE = { fullName: 'Jane Doe' };
const API = { before: { fullName: 'Jane Doe' }, after: { displayName: 'Jane Doe' } };
const SCHEMA = { before: { fullName: 'string' }, after: { displayName: 'string' } };

const renderName = (user) => String(user.fullName);

function parse(schema, obj) {
  for (const [key, type] of Object.entries(schema)) {
    if (typeof obj[key] !== type) throw new Error(`${key}: expected ${type}, received ${typeof obj[key]}`);
  }
  return obj;
}

export function runCase(mode, renamed) {
  const v = renamed ? 'after' : 'before';
  let test;
  try {
    const data = mode === 'fixed' ? parse(SCHEMA[v], FIXTURE) : FIXTURE;
    test = renderName(data) === 'Jane Doe' ? { pass: true, text: 'pass' } : { pass: false, text: 'fail: wrong name' };
  } catch (e) {
    test = { pass: false, text: 'fail: ' + e.message };
  }
  return { test, prod: renderName(API[v]) };
}

export function initDemo(root) {
  const viewport = root.querySelector('.case-demo__viewport');
  const stateLabel = root.querySelector('.case-demo__state-label');
  const buttons = root.querySelectorAll('[data-demo-state]');
  let mode = root.dataset.start || 'fixed';
  let renamed = true;

  viewport.innerHTML = `
    <label class="cbk-ct__toggle"><input type="checkbox" checked><span>Backend has renamed <code>fullName</code> to <code>displayName</code></span></label>
    <dl class="cbk-ct__out">
      <div><dt>Test file uses</dt><dd data-k="uses"></dd></div>
      <div><dt>Test run in CI</dt><dd data-k="test"></dd></div>
      <div><dt>Real API, same component</dt><dd data-k="prod"></dd></div>
    </dl>
    <p class="cbk-ct__note" data-k="note"></p>
    <style>
      .cbk-ct__toggle { display: flex; gap: 8px; align-items: flex-start; font-size: 0.875rem; margin-bottom: 12px; overflow-wrap: anywhere; }
      .cbk-ct__toggle input { margin-top: 4px; flex: none; }
      .cbk-ct__out { margin: 0; display: grid; gap: 8px; }
      .cbk-ct__out div { display: flex; flex-wrap: wrap; gap: 4px 8px; padding: 8px; border: 1px solid var(--casebook-border); border-radius: 8px; background: var(--casebook-surface-2); }
      .cbk-ct__out dt { flex: 1 1 9rem; font-size: 0.8125rem; color: var(--casebook-ink-faint); }
      .cbk-ct__out dd { flex: 1 1 12rem; min-width: 0; margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.8125rem; overflow-wrap: anywhere; }
      .cbk-ct__note { font-size: 0.8125rem; color: var(--casebook-ink-faint); margin: 12px 0 0; min-height: 3em; }
    </style>`;
  const box = viewport.querySelector('input');
  const out = (k) => viewport.querySelector(`[data-k="${k}"]`);

  function render() {
    const r = runCase(mode, renamed);
    out('uses').textContent = mode === 'fixed' ? 'the fixture, parsed with the shared schema' : 'the fixture as typed';
    out('test').textContent = (r.test.pass ? '✓ ' : '✗ ') + r.test.text;
    out('prod').textContent = 'renders "' + r.prod + '"';
    out('note').textContent = !renamed
      ? 'Before the rename, both strategies agree with the real API.'
      : r.test.pass
        ? 'The suite is green while the real API makes the component render "undefined". Nothing tells you.'
        : 'The schema bump fails the test in CI, so the rename is caught before anyone ships it.';
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.demoState === mode)));
    const active = [...buttons].find((b) => b.dataset.demoState === mode);
    if (stateLabel && active) stateLabel.textContent = 'Showing: ' + active.textContent.trim();
  }

  box.addEventListener('change', () => { renamed = box.checked; render(); });
  buttons.forEach((b) => b.addEventListener('click', () => { mode = b.dataset.demoState; render(); }));
  render();
}
