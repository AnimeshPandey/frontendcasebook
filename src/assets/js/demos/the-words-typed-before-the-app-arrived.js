import { wireToggleDemo } from './_demo-utils.js';

const box = (id) => `<label class="dk-fs-13" for="${id}">Message</label>
  <textarea id="${id}" rows="2" class="cbk-draft" autocomplete="off"></textarea>`;

const draw = (vp, keep, side) => {
  vp.innerHTML = `<style>.cbk-draft { display:block; box-sizing:border-box; width:100%; max-width:26rem; margin-top:4px; padding:8px; border:2px solid var(--casebook-ink); border-radius:8px; background:var(--casebook-surface); color:var(--casebook-ink); font:inherit; }</style>
    <p class="dk-m-0 dk-fs-13 dk-lh-15">The box below is plain HTML. The app that owns it takes three seconds to arrive. Press the button, then type straight away.</p>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-load>Load the page</button></p>
    <div class="dk-mt-8" data-host></div>
    <p class="dk-break dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const host = vp.querySelector('[data-host]');
  const load = vp.querySelector('[data-load]');
  const status = vp.querySelector('[data-state]');
  const id = `cbk-draft-${side}`;
  load.addEventListener('click', () => {
    load.disabled = true;
    host.innerHTML = box(id);
    host.querySelector('textarea').focus();
    status.className = '';
    status.textContent = 'The app is loading. Type now.';
    setTimeout(() => {
      if (!host.isConnected) return;
      const early = host.querySelector('textarea');
      const draft = { text: early.value, start: early.selectionStart, end: early.selectionEnd, focused: document.activeElement === early };
      // What a first render does: the old elements go and new ones take their place.
      host.innerHTML = box(id);
      const next = host.querySelector('textarea');
      if (keep) {
        next.value = draft.text;
        if (draft.focused) {
          next.focus();
          next.setSelectionRange(draft.start, draft.end);
        }
      }
      load.disabled = false;
      if (!draft.text) {
        status.textContent = 'The app started before anything was typed. Load the page again.';
      } else if (next.value === draft.text) {
        status.textContent = `The app started. You typed ${draft.text.length} characters and the box kept them.`;
        status.className = 'dk-ok';
      } else {
        status.textContent = `The app started. You typed ${draft.text.length} characters and the box is now empty.`;
        status.className = 'dk-bad';
      }
    }, 3000);
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false, 'broken'),
    renderFixed: (vp) => draw(vp, true, 'fixed'),
  });
}
