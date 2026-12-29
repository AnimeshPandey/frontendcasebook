import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  // One confirm dialog shared by every row, as most apps build it.
  const draw = (vp, reset) => {
    vp.innerHTML = `<ul class="dk-m-0 dk-fs-13 dk-lh-15">
        <li><code>draft.txt</code> <button type="button" data-del="draft.txt" aria-label="Delete draft.txt">Delete</button></li>
        <li class="dk-mt-8"><code>budget.csv</code> <button type="button" data-del="budget.csv" aria-label="Delete budget.csv">Delete</button></li>
      </ul>
      <dialog>
        <p class="dk-m-0" data-question></p>
        <form method="dialog" class="dk-mt-8"><button value="delete">Yes, delete it</button></form>
        <p class="dk-mt-8 dk-m-0"><button type="button" data-x aria-label="Close without deleting">×</button></p>
      </dialog>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    const dialog = vp.querySelector('dialog');
    const status = vp.querySelector('[data-state]');
    let pending = null;
    let confirmed = false; // only for the message below, not used to decide
    vp.querySelectorAll('[data-del]').forEach((button) => button.addEventListener('click', () => {
      pending = button;
      confirmed = false;
      vp.querySelector('[data-question]').textContent = `Delete ${button.dataset.del}?`;
      if (reset) dialog.returnValue = '';
      dialog.showModal();
    }));
    dialog.querySelector('form').addEventListener('submit', () => { confirmed = true; });
    vp.querySelector('[data-x]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      const name = pending.dataset.del;
      if (dialog.returnValue === 'delete') {
        pending.closest('li').remove();
        status.textContent = confirmed ? `${name} was deleted.` : `${name} was deleted, although you closed the dialog.`;
        status.className = confirmed ? 'dk-ok' : 'dk-bad';
      } else {
        status.textContent = `${name} was kept.`;
        status.className = 'dk-ok';
      }
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
