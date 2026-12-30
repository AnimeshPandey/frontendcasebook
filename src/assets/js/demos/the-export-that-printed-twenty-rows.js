import { wireToggleDemo } from './_demo-utils.js';

const TOTAL = 500;
const SHOWN = 20;
const line = (i) => `<tr data-line><td class="dk-p-8 dk-border-b">Line ${i + 1}</td><td class="dk-p-8 dk-border-b">Box of fittings</td></tr>`;
const space = '<tr aria-hidden="true" data-space><td colspan="2" class="dk-p-0"></td></tr>';

const draw = (vp, now) => {
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">A packing list of ${TOTAL} lines. Only ${SHOWN} rows are in the page at a time, and they change as you scroll.</p>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-print>Print</button></p>
    <div class="dk-mt-8 dk-h-180 dk-overflow-y-auto dk-border dk-r-8 dk-fs-13 dk-lh-15" data-box tabindex="0" role="region" aria-label="Packing list">
      <table class="dk-w-full"><tbody data-rows></tbody></table>
    </div>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const box = vp.querySelector('[data-box]');
  const rows = vp.querySelector('[data-rows]');
  const status = vp.querySelector('[data-state]');
  let printing = false;
  let height = 36;
  const render = () => {
    const count = printing ? TOTAL : SHOWN;
    const first = printing ? 0 : Math.max(0, Math.min(TOTAL - SHOWN, Math.floor(box.scrollTop / height) - 5));
    rows.innerHTML = space + Array.from({ length: count }, (_, i) => line(first + i)).join('') + space;
    height = rows.querySelector('[data-line]').offsetHeight || height;
    const [above, below] = rows.querySelectorAll('[data-space]');
    above.style.height = `${first * height}px`;
    below.style.height = `${(TOTAL - first - count) * height}px`;
  };
  const scrollBox = (on) => {
    box.classList.toggle('dk-h-180', on);
    box.classList.toggle('dk-overflow-y-auto', on);
  };
  box.addEventListener('scroll', () => { if (!printing) render(); });
  render();
  // What a beforeprint handler does. The broken one leaves the work for a later task.
  const beforePrint = () => {
    printing = true;
    if (now) {
      scrollBox(false);
      render();
    } else {
      setTimeout(render);
    }
  };
  vp.querySelector('[data-print]').addEventListener('click', () => {
    const at = box.scrollTop;
    beforePrint();
    const taken = rows.querySelectorAll('[data-line]').length; // a print takes the page here
    printing = false;
    scrollBox(true);
    render();
    box.scrollTop = at;
    status.textContent = `When the print took the page, it held ${taken} of ${TOTAL} lines.`;
    status.className = taken === TOTAL ? 'dk-ok' : 'dk-bad';
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
