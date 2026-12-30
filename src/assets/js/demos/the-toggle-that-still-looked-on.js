import { wireToggleDemo } from './_demo-utils.js';

const draw = (vp, honest) => {
  const look = honest
    ? `.cbk-t[aria-pressed="true"] { background:var(--casebook-ink); color:var(--casebook-surface); }
       @media (hover: hover) { .cbk-t:hover { outline:2px dashed var(--casebook-ink); outline-offset:3px; } }`
    : `.cbk-t:hover, .cbk-t[aria-pressed="true"] { background:var(--casebook-ink); color:var(--casebook-surface); }`;
  vp.innerHTML = `<style>.cbk-t { min-height:44px; padding:0 16px; border:2px solid var(--casebook-ink); border-radius:999px; background:var(--casebook-surface); color:var(--casebook-ink); font:inherit; cursor:pointer; } ${look}
      @media (forced-colors: active) { ${honest ? '.cbk-t[aria-pressed="true"]' : '.cbk-t:hover, .cbk-t[aria-pressed="true"]'} { forced-color-adjust:none; background:Highlight; color:HighlightText; } }</style>
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Turn the alerts on, then off again. Watch the button after the second press, before you move away or touch anything else.</p>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="cbk-t" aria-pressed="false">Price alerts</button></p>
    <p class="dk-break dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const button = vp.querySelector('.cbk-t');
  // The fill drawn while the alerts were on, to compare with what is drawn once they are off.
  let onFill = '';
  const status = vp.querySelector('[data-state]');
  button.addEventListener('click', () => {
    const on = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(on));
    requestAnimationFrame(() => {
      const fill = getComputedStyle(button).backgroundColor;
      if (on) {
        onFill = fill;
        status.textContent = 'Alerts are on, and the button is filled.';
        status.className = 'dk-ok';
      } else if (fill === onFill) {
        status.textContent = 'Alerts are off, but after that press the button still looked on.';
        status.className = 'dk-bad';
      } else {
        status.textContent = 'Alerts are off, and after that press the button looked off.';
        status.className = 'dk-ok';
      }
    });
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
