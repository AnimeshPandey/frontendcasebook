import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Each row: the text in the file (day first) and the day it means.
const ROWS = [
  { name: 'Asha', text: '03/04/2026', meant: '3 April' },
  { name: 'Bo', text: '25/04/2026', meant: '25 April' },
  { name: 'Chen', text: '11/12/2026', meant: '11 December' },
];
const SMALL = ROWS.filter((row) => Number(row.text.slice(0, 2)) <= 12);

export function play({ declared, small = false }) {
  const rows = (small ? SMALL : ROWS).map((row) => {
    const [first, second] = row.text.split('/').map(Number);
    const [day, month] = declared ? [first, second] : [second, first];
    const stored = month <= 12 ? `${day} ${MONTHS[month - 1]}` : null;
    return { ...row, stored };
  });
  return {
    rows,
    rejected: rows.filter((row) => !row.stored).length,
    wrong: rows.filter((row) => row.stored && row.stored !== row.meant).length,
  };
}

export function initDemo(root) {
  let small = false;
  let declared = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="small"> <span>Test with a sample that has no day after the 12th</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'small') return;
        small = event.target.checked;
        draw(vp);
      });
    }
    const { rows, rejected, wrong } = play({ declared, small });
    const summary = `${rejected} rejected, ${wrong} stored wrong.`;
    vp.querySelector('[data-out]').innerHTML = `
      <ul class="dk-m-0">${rows.map((row) => `<li>${row.name}: ${row.text} means ${row.meant}. Stored: <strong>${row.stored ?? 'nothing'}</strong>.</li>`).join('')}</ul>
      <p class="dk-m-0 dk-mt-10" role="status">${status(summary, rejected || wrong ? 'bad' : 'ok')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { declared = false; draw(vp); },
    renderFixed: (vp) => { declared = true; draw(vp); },
  });
}
