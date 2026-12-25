/**
 * demos/aesthetic-usability-effect.js
 * Export: initDemo(root, { demoType })
 * demoType "toggle": both modes run the exact same saveSettings() function
 * with the exact same 900ms unannounced delay and the exact same success
 * message — the ONLY difference between "broken" (rough) and "fixed"
 * (polished) is inline CSS on the shell markup. This is deliberate: the
 * case's whole point is that identical functionality reads differently
 * depending on visual polish, so the JS behavior must be provably
 * identical between the two toggle states, only renderShell()'s styling
 * branches on mode.
 */
import { wireToggleDemo } from './_demo-utils.js';

const SAVE_DELAY_MS = 900;

/** Identical in both modes — no branching on visual treatment here. */
function saveSettings() {
  return new Promise((resolve) => setTimeout(resolve, SAVE_DELAY_MS));
}

function roughShell() {
  return `
    <div class="dk-bg-surface-2 dk-ink dk-p-10 dk-ff-arial-sans-serif">
      <label class="dk-block dk-fs-12 dk-mb-2" for="cbk-aue-name">Display name</label>
      <input class="dk-w-full dk-p-3 dk-border-1-solid-border-2 dk-mb-8 dk-fs-13 dk-border-box" id="cbk-aue-name" type="text" value="Priya Shah">
      <label class="dk-block dk-fs-12 dk-mb-2" for="cbk-aue-notif">Email notifications</label>
      <select class="dk-w-full dk-p-3 dk-border-1-solid-border-2 dk-mb-10 dk-fs-13 dk-border-box" id="cbk-aue-notif">
        <option>All activity</option>
        <option selected>Mentions only</option>
        <option>None</option>
      </select>
      <button id="cbk-aue-save" type="button" data-own-look style="padding:4px 10px;background:var(--casebook-surface);color:var(--casebook-ink);border:1px solid var(--casebook-border-2);font-size:12px;cursor:pointer;">Save changes</button>
      <span class="dk-fs-11 dk-ml-8 dk-ink" id="cbk-aue-status"></span>
    </div>
  `;
}

function polishedShell() {
  return `
    <div class="dk-bg-surface-2 dk-p-20 dk-r-12">
      <label class="dk-block dk-fs-12-5 dk-mb-6 dk-ink" for="cbk-aue-name" style="font-weight:600;">Display name</label>
      <input class="dk-w-full dk-p-9-12 dk-border dk-r-8 dk-mb-16 dk-fs-13-5 dk-border-box dk-bg dk-ink" id="cbk-aue-name" type="text" value="Priya Shah">
      <label class="dk-block dk-fs-12-5 dk-mb-6 dk-ink" for="cbk-aue-notif" style="font-weight:600;">Email notifications</label>
      <select class="dk-w-full dk-p-9-12 dk-border dk-r-8 dk-mb-18 dk-fs-13-5 dk-border-box dk-bg dk-ink" id="cbk-aue-notif">
        <option>All activity</option>
        <option selected>Mentions only</option>
        <option>None</option>
      </select>
      <button class="dk-btn dk-btn--primary" id="cbk-aue-save" type="button">Save changes</button>
      <span class="dk-fs-12 dk-ml-10 dk-faint" id="cbk-aue-status"></span>
    </div>
  `;
}

function setup(vp, mode) {
  vp.innerHTML = mode === 'broken' ? roughShell() : polishedShell();
  const btn = vp.querySelector('#cbk-aue-save');
  const status = vp.querySelector('#cbk-aue-status');

  btn.addEventListener('click', () => {
    // Identical call, identical delay, identical outcome in both modes —
    // no loading indicator either way, matching the case's premise that
    // the friction itself (an unannounced delay) is unchanged.
    btn.disabled = true;
    saveSettings().then(() => {
      status.textContent = 'Saved';
      btn.disabled = false;
    });
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
