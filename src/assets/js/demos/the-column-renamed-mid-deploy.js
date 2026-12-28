import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

const SERVERS = 4;

// How many servers run the new code after each step.
const FORWARD = [0, 1, 2, 3, 4];
const WITH_ROLLBACK = [0, 1, 2, 1, 0];

export function play({ expand, rollback = false }) {
  const columns = expand ? ['name', 'full_name'] : ['full_name'];
  // With the column added first, the new code still reads the old one until the copy is done.
  const reads = { old: 'name', new: expand ? 'name' : 'full_name' };
  let failed = 0;
  const steps = (rollback ? WITH_ROLLBACK : FORWARD).map((fresh) => {
    const versions = Array.from({ length: SERVERS }, (_, i) => (i < fresh ? 'new' : 'old'));
    const errors = versions.filter((v) => !columns.includes(reads[v])).length;
    failed += errors;
    return { old: SERVERS - fresh, new: fresh, errors };
  });
  return { steps, failed, requests: steps.length * SERVERS };
}

export function initDemo(root) {
  let rollback = false;
  let expand = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="rollback"> <span>Roll back after two servers</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'rollback') return;
        rollback = event.target.checked;
        draw(vp);
      });
    }
    const { steps, failed, requests } = play({ expand, rollback });
    const first = expand ? 'Add the column full_name.' : 'Rename the column name to full_name.';
    const lines = steps.map((s) => `<li>${s.old} old, ${s.new} new: ${s.errors} of ${SERVERS} requests fail.</li>`).join('');
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0">First: ${first}</p>
      <ol class="dk-m-0 dk-mt-10">${lines}</ol>
      <p class="dk-m-0 dk-mt-10">Failed requests: <strong>${failed}</strong> of ${requests}</p>
      <p class="dk-m-0 dk-mt-10" role="status">${failed === 0 ? status('Both versions find their column.', 'ok') : status('Old code asks for a column that is gone.', 'bad')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { expand = false; draw(vp); },
    renderFixed: (vp) => { expand = true; draw(vp); },
  });
}
