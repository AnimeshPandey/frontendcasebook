/**
 * demos/aria-live-polite-errors.js
 * Export: initDemo(root)
 *
 * A static demo can't literally run a screen reader, so this simulates
 * one: a "What a screen reader hears" transcript log next to the form,
 * driven by whether the error container is actually wired as a live
 * region. Broken mode renders an identical visual error but never logs
 * an announcement; fixed mode's error container is aria-live="polite"
 * from the start, and every error write also appends to the transcript.
 */
import { wireToggleDemo } from './_demo-utils.js';

function formMarkup({ errorId, liveAttrs }) {
  return `
    <label class="dk-fs-12 dk-muted dk-block dk-mb-4" for="alp-email">Email</label>
    <input class="dk-w-full dk-p-8-10 dk-r-6 dk-border dk-bg dk-ink dk-fs-13 dk-border-box" id="alp-email" type="text" placeholder="you@mail.com" />
    <p class="dk-fs-12 dk-bad dk-m-t6 dk-min-h-16" id="${errorId}" ${liveAttrs}></p>
    <button class="dk-btn dk-btn--primary dk-mt-10" id="${errorId}-submit">Submit</button>
  `;
}

function isValidEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

function mount(vp, live) {
  const id = live ? 'alp-fixed-error' : 'alp-broken-error';
  vp.innerHTML = `
    <p class="dk-fs-11 dk-faint dk-m-b10">${live
    ? '✓ Error container is aria-live="polite" from first render, announced automatically.'
    : '✗ Error text has no aria-live or role. Visible, but never announced.'}</p>
    ${formMarkup({ errorId: id, liveAttrs: live ? 'aria-live="polite"' : '' })}
    <div class="dk-mt-14 dk-p-10 dk-bg-surface-2 dk-border dk-r-6">
      <p class="dk-fs-11 dk-muted dk-m-b6 dk-fw-600">What a screen reader hears</p>
      <p class="dk-fs-12 dk-faint dk-m-0" data-log>(nothing yet. Submit with a bad email to try it)</p>
    </div>
  `;
  const input = vp.querySelector('#alp-email');
  const error = vp.querySelector('#' + id);
  const logEl = vp.querySelector('[data-log]');
  const log = [];
  vp.querySelector('#' + id + '-submit').addEventListener('click', () => {
    if (!isValidEmail(input.value)) {
      const msg = 'Please enter a valid email address.';
      // Update in place: replacing the region would drop it from the a11y tree.
      error.textContent = msg;
      log.push(live ? 'Announced: "' + msg + '"' : 'Nothing announced (error has no live-region attribute)');
    } else {
      error.textContent = '';
      log.push('✓ Submitted successfully.');
    }
    logEl.innerHTML = log.join('<br>');
  });
}

function renderBroken(vp) { mount(vp, false); }
function renderFixed(vp) { mount(vp, true); }

export function initDemo(root) {
  wireToggleDemo(root, { renderBroken, renderFixed });
}
