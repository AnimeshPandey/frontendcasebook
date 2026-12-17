const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TD = 'padding:4px 6px;border-top:1px solid var(--casebook-border);vertical-align:top;';

function imperativeModal() {
  let open = false;
  return {
    handle: { open: () => { open = true; }, close: () => { open = false; } },
    pressEscape: () => { open = false; },
    clickBackdrop: () => { open = false; },
    get visible() { return open; },
  };
}

function controlledModal(props) {
  return {
    pressEscape: () => props.onClose(),
    clickBackdrop: () => props.onClose(),
    get visible() { return props.isOpen(); },
  };
}

function runImperative() {
  const modal = imperativeModal();
  let parentThinksOpen = false;
  const log = [];
  const step = (what, fn) => { fn(); log.push([what, parentThinksOpen, modal.visible]); };
  step('Parent: "Edit profile" clicked', () => { modal.handle.open(); parentThinksOpen = true; });
  step('User presses Escape', () => modal.pressEscape());
  step('Parent: toggle button clicked', () => { if (parentThinksOpen) { modal.handle.close(); parentThinksOpen = false; } else { modal.handle.open(); parentThinksOpen = true; } });
  step('Parent: toggle button clicked again', () => { if (parentThinksOpen) { modal.handle.close(); parentThinksOpen = false; } else { modal.handle.open(); parentThinksOpen = true; } });
  return log;
}

function runControlled() {
  let isOpen = false;
  const modal = controlledModal({ isOpen: () => isOpen, onClose: () => { isOpen = false; } });
  const log = [];
  const step = (what, fn) => { fn(); log.push([what, isOpen, modal.visible]); };
  step('Parent: "Edit profile" clicked', () => { isOpen = true; });
  step('User presses Escape', () => modal.pressEscape());
  step('Parent: toggle button clicked', () => { isOpen = !isOpen; });
  step('Parent: toggle button clicked again', () => { isOpen = !isOpen; });
  return log;
}

const table = (title, log) => `
  <table style="border-collapse:collapse;width:100%;min-width:360px;margin-top:8px;">
    <caption style="text-align:start;font-weight:600;padding-bottom:4px;">${title}</caption>
    <thead><tr><th scope="col" style="text-align:start;padding:4px 6px;">Step</th><th scope="col" style="text-align:start;padding:4px 6px;">Parent thinks</th><th scope="col" style="text-align:start;padding:4px 6px;">Dialog is</th></tr></thead>
    <tbody>${log.map(([what, p, d]) => `<tr><td style="${TD}">${what}</td><td style="${TD}">${p ? 'open' : 'closed'}</td><td style="${TD}color:${p === d ? OK : BAD};font-weight:${p === d ? 400 : 600};">${d ? 'open' : 'closed'}${p === d ? '' : ' (out of sync)'}</td></tr>`).join('')}</tbody>
  </table>`;

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  host.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Run the same four steps on both modals</button>
    </div>
    <div data-out role="status" tabindex="0" style="margin-top:10px;font-size:12.5px;color:var(--casebook-ink);overflow-x:auto;"></div>`;

  host.querySelector('[data-run]').addEventListener('click', () => {
    const a = runImperative();
    const b = runControlled();
    const bad = a.filter(([, p, d]) => p !== d).length;
    host.querySelector('[data-out]').innerHTML = `${table('Imperative handle { open, close }', a)}${table('Controlled: isOpen and onClose props', b)}
      <p style="margin:6px 0 0;">The handle version was out of sync in ${bad} of 4 steps, and the first toggle click did nothing visible. The controlled version has one source of truth, so it can't disagree with itself.</p>`;
  });
}
