import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const SWITCHES = ['Email me a weekly summary', 'Push alerts for mentions', 'SMS reminders'];

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <style>
      .cbk-sro .sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; border:0; }
      .cbk-sro.is-fixed .skip.sr-only:focus { position:static; width:auto; height:auto; margin:0 0 8px; overflow:visible; clip-path:none; white-space:normal; display:inline-block; padding:6px 10px; border-radius:6px; background:#1f1d1a; color:#fff; }
      .cbk-sro { position:relative; padding:12px; border:1px solid var(--casebook-border); border-radius:10px; background:#fff; color:#1f1d1a; font:13.5px/1.4 system-ui,sans-serif; }
      .cbk-sro *:focus { outline:none; }
      .cbk-sro .sw { display:flex; align-items:center; gap:10px; padding:7px 0; cursor:pointer; }
      .cbk-sro .track { flex:none; position:relative; width:34px; height:20px; border-radius:10px; background:#c9c4ba; transition:background .15s; }
      .cbk-sro .track::after { content:''; position:absolute; top:2px; left:2px; width:16px; height:16px; border-radius:50%; background:#fff; transition:transform .15s; }
      .cbk-sro input:checked + .track { background:#2F8A4A; }
      .cbk-sro input:checked + .track::after { transform:translateX(14px); }
      .cbk-sro .upload { display:inline-block; margin-top:6px; padding:6px 12px; border:1px solid #c9c4ba; border-radius:6px; cursor:pointer; }
      .cbk-sro .save { margin-top:12px; padding:7px 14px; border:0; border-radius:6px; background:#1f5f9f; color:#fff; font:inherit; font-weight:600; cursor:pointer; }
      .cbk-sro .save:focus-visible, .cbk-sro.is-fixed .skip:focus-visible { outline:3px solid #B8562F; outline-offset:2px; }
      .cbk-sro.is-fixed input:focus-visible + .track, .cbk-sro.is-fixed input:focus-visible + .upload { outline:3px solid #B8562F; outline-offset:2px; }
    </style>
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px;">
      <button type="button" data-start style="${BTN}">Start here</button>
      <span style="font-size:12.5px;color:var(--casebook-ink-muted);">then press Tab through the form</span>
    </div>
    <form class="cbk-sro ${fixed ? 'is-fixed' : ''}" data-form>
      <a href="#cbk-sro-save" class="skip sr-only" data-name="Skip to Save link">Skip to Save</a>
      <p style="margin:0 0 4px;font-weight:700;">Notifications</p>
      ${SWITCHES.map((s, i) => `<label class="sw"><input type="checkbox" class="sr-only" data-name="${s} switch" ${i === 0 ? 'checked' : ''}><span class="track" aria-hidden="true"></span>${s}</label>`).join('')}
      <div style="margin-top:6px;">Profile photo</div>
      <input type="file" id="cbk-sro-file" class="sr-only" accept="image/*" data-name="Choose a photo file input"><label for="cbk-sro-file" class="upload">Choose a photo</label>
      <div><button type="button" class="save" id="cbk-sro-save" data-name="Save button">Save</button></div>
    </form>
    <ol data-log style="margin:10px 0 0;padding-left:20px;font-size:12.5px;color:var(--casebook-ink);"></ol>
    <p data-summary role="status" style="margin:6px 0 0;font-size:13px;color:var(--casebook-ink);">Press "Start here", then Tab.</p>`;

  const form = vp.querySelector('[data-form]');
  const log = vp.querySelector('[data-log]');
  const summary = vp.querySelector('[data-summary]');
  let stops = 0;
  let hidden = 0;

  const focusVisible = (el) => {
    const target = el.getBoundingClientRect().width > 2 ? el : el.nextElementSibling;
    return !!target && getComputedStyle(target).outlineStyle !== 'none';
  };
  form.addEventListener('submit', (e) => e.preventDefault(), { signal: ac.signal });

  vp.querySelector('[data-start]').addEventListener('click', (e) => {
    stops = 0; hidden = 0; log.innerHTML = '';
    summary.textContent = 'Now press Tab.';
    e.currentTarget.focus();
  }, { signal: ac.signal });

  form.addEventListener('focusin', (e) => {
    const el = e.target;
    if (!el.dataset.name) return;
    const ok = focusVisible(el);
    stops++;
    if (!ok) hidden++;
    log.insertAdjacentHTML('beforeend', `<li style="margin:2px 0;">${el.dataset.name}: <span style="font-weight:600;color:${ok ? OK : BAD};">${ok ? 'focus visible' : 'focus invisible'}</span></li>`);
    summary.textContent = `Tab stops so far: ${stops}. Stops where you couldn't see focus: ${hidden}.`;
  }, { signal: ac.signal });

  form.querySelector('.skip').addEventListener('click', (e) => {
    e.preventDefault();
    form.querySelector('.save').focus();
  }, { signal: ac.signal });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
