/**
 * demos/focus-trap-modal.js
 * Export: initDemo(root, { demoType })
 * demoType "toggle": a real confirmation dialog with real focusable fields.
 * "broken" mode attaches no keydown handler — native Tab order is left to
 * carry focus wherever the DOM puts it next (a real page link sitting right
 * behind the dialog). "fixed" mode intercepts Tab/Shift+Tab at the dialog's
 * boundary and explicitly returns focus to the trigger on close. Every
 * focus change here is a real .focus() call / real browser Tab keypress,
 * not a simulated animation.
 */
import { wireToggleDemo } from './_demo-utils.js';

function shell() {
  return `
    <div class="dk-fs-11 dk-faint dk-m-b10">
      Tab through the dialog with your keyboard. Try Tab from the Delete button, or Shift+Tab from the Name field.
    </div>
    <div class="dk-relative dk-border dk-r-8 dk-p-14 dk-bg-surface-2 dk-min-h-170">
      <button class="dk-btn dk-btn--primary" id="cbk-ftm-trigger">Open "Delete project" dialog</button>

      <div class="dk-mt-12 dk-border-1-solid-accent dk-r-8 dk-p-12 dk-bg" id="cbk-ftm-dialog" role="dialog" aria-modal="true" aria-label="Delete project" hidden
          >
        <p class="dk-fs-12-5 dk-m-b8 dk-fw-600">Delete project?</p>
        <label class="dk-block dk-fs-11-5 dk-mb-6">Project name
          <input class="dk-block dk-w-full dk-border-box dk-mt-3 dk-p-5-7 dk-fs-12 dk-border dk-r-5" id="cbk-ftm-name" type="text" placeholder="type project name to confirm">
        </label>
        <label class="dk-flex dk-gap-6 dk-items-center dk-fs-11-5 dk-mb-10">
          <input id="cbk-ftm-checkbox" type="checkbox"> I understand this can't be undone
        </label>
        <button class="dk-btn" id="cbk-ftm-cancel" type="button">Cancel</button>
        <button id="cbk-ftm-delete" type="button" data-own-look style="padding:6px 12px;background:var(--casebook-critical);color:var(--casebook-bg);border:none;border-radius:6px;font-size:12px;cursor:pointer;min-height:34px;margin-left:8px;">Delete</button>
      </div>

      <a class="dk-inline-block dk-mt-12 dk-fs-12 dk-faint" id="cbk-ftm-page-link" href="#">Page link (still live behind the dialog. The next stop in tab order once the dialog's fields run out)</a>
    </div>
    <div class="dk-mt-10 dk-fs-11-5 dk-mono dk-faint dk-p-8-10 dk-bg-surface-2 dk-border dk-r-6 dk-min-h-70 dk-pre-line" id="cbk-ftm-log">Open the dialog, then Tab to the end of it.</div>
  `;
}

function wireCommon(vp) {
  const trigger  = vp.querySelector('#cbk-ftm-trigger');
  const pageLink = vp.querySelector('#cbk-ftm-page-link');
  const dialog   = vp.querySelector('#cbk-ftm-dialog');
  const name     = vp.querySelector('#cbk-ftm-name');
  const checkbox = vp.querySelector('#cbk-ftm-checkbox');
  const cancel   = vp.querySelector('#cbk-ftm-cancel');
  const del      = vp.querySelector('#cbk-ftm-delete');
  const log      = vp.querySelector('#cbk-ftm-log');
  const lines = [];
  const push = (l) => { lines.push(l); log.textContent = lines.join('\n'); };

  function openDialog() {
    dialog.hidden = false;
    name.focus();
    push('[open] dialog shown: focus moved to Name field');
  }

  trigger.addEventListener('click', () => { lines.length = 0; openDialog(); });
  pageLink.addEventListener('click', (e) => e.preventDefault());

  return { trigger, pageLink, dialog, name, checkbox, cancel, del, log, push, openDialog };
}

function setupBroken(vp) {
  vp.innerHTML = shell();
  const { pageLink, dialog, name, cancel, del, push } = wireCommon(vp);

  del.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && !e.shiftKey) {
      push('[Tab on Delete] no handler intercepts: native tab order takes over');
    }
  });
  pageLink.addEventListener('focus', () => {
    if (!dialog.hidden) push('RESULT: ✗ focus escaped onto a real page link still behind the dialog');
  });

  function closeDialog() {
    dialog.hidden = true;
    push('[close] dialog hidden: focus not explicitly returned');
    setTimeout(() => {
      const where = document.activeElement === document.body ? '<body> (browser default)' : (document.activeElement && document.activeElement.tagName) || 'unknown';
      push('RESULT: ✗ focus landed on ' + where + ', not the trigger button');
    }, 0);
  }
  cancel.addEventListener('click', closeDialog);
  del.addEventListener('click', closeDialog);
  void name;
}

function setupFixed(vp) {
  vp.innerHTML = shell();
  const { trigger, dialog, name, checkbox, cancel, del, push } = wireCommon(vp);
  const focusable = [name, checkbox, cancel, del];

  dialog.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const list = focusable.filter((el) => !el.disabled);
    const first = list[0];
    const last  = list[list.length - 1];
    if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
      push('[Tab on Delete] wrapped back to Name: focus stayed inside the dialog');
    } else if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
      push('[Shift+Tab on Name] wrapped to Delete: focus stayed inside the dialog');
    }
  });

  function closeDialog() {
    dialog.hidden = true;
    trigger.focus();
    push('[close] focus explicitly returned to the trigger button');
    push('RESULT: ✓ focus never left the dialog while open, and returned to the trigger on close');
  }
  cancel.addEventListener('click', closeDialog);
  del.addEventListener('click', closeDialog);
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setupBroken(vp),
    renderFixed: (vp) => setupFixed(vp),
  });
}
