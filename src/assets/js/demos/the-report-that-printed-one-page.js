import { wireToggleDemo } from './_demo-utils.js';

const draw = (vp, released) => {
  vp.innerHTML = `<div class="dk-border dk-r-8 dk-flex dk-col dk-h-200 dk-fs-13 dk-lh-15" data-shell>
      <div class="dk-p-8-12 dk-border-b dk-bg-surface-2"><strong>Invoice 1042</strong></div>
      <div class="dk-flex-1 dk-overflow-auto" data-main tabindex="0" role="region" aria-label="Invoice lines">
        ${Array.from({ length: 30 }, (_, i) => `<p class="dk-m-0 dk-p-8-12" data-row>Line ${i + 1}</p>`).join('')}
      </div>
    </div>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-print>Preview the printout</button></p>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const shell = vp.querySelector('[data-shell]');
  const main = vp.querySelector('[data-main]');
  const status = vp.querySelector('[data-state]');
  vp.querySelector('[data-print]').addEventListener('click', () => {
    if (released) {
      // What the print rules do: no fixed height, no scrolling box.
      shell.classList.remove('dk-h-200');
      main.classList.remove('dk-overflow-auto');
    }
    main.scrollTop = 0;
    // Paper cannot scroll: a row is printed only if it is inside the box.
    const bottom = main.getBoundingClientRect().bottom + 1;
    const rows = [...main.querySelectorAll('[data-row]')];
    const printed = rows.filter((row) => row.getBoundingClientRect().bottom <= bottom).length;
    status.textContent = `${printed} of ${rows.length} lines reach the paper.`;
    status.className = printed === rows.length ? 'dk-ok' : 'dk-bad';
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
