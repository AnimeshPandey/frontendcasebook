import { wireToggleDemo } from './_demo-utils.js';

const FILES = ['budget.csv', 'notes.md', 'photo.png'];

export function initDemo(root) {
  // A folder whose files are fetched when it is opened.
  const draw = (vp, inherit) => {
    const marks = new Map(); // what the person chose: id -> ticked or not
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15"><label><input type="checkbox" data-folder> Folder <code>trip</code></label>
      <button type="button" data-open>Open folder</button></p>
      <ul class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15" data-files></ul>
      <p class="dk-mt-8 dk-m-0"><button type="button" data-send>Share what is ticked</button></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    const folder = vp.querySelector('[data-folder]');
    const list = vp.querySelector('[data-files]');
    const status = vp.querySelector('[data-state]');
    folder.addEventListener('change', () => {
      marks.clear();
      marks.set('trip', folder.checked);
      list.querySelectorAll('input').forEach((box) => { box.checked = folder.checked; });
    });
    vp.querySelector('[data-open]').addEventListener('click', (event) => {
      event.target.disabled = true;
      for (const name of FILES) {
        const item = list.appendChild(document.createElement('li'));
        const label = item.appendChild(document.createElement('label'));
        const box = label.appendChild(document.createElement('input'));
        box.type = 'checkbox';
        // A new row either takes the folder's answer or starts empty.
        box.checked = inherit ? marks.get('trip') === true : false;
        box.addEventListener('change', () => {
          marks.set(name, box.checked);
          const ticked = [...list.querySelectorAll('input')].filter((b) => b.checked).length;
          folder.checked = ticked === FILES.length;
          folder.indeterminate = ticked > 0 && ticked < FILES.length;
        });
        label.append(` ${name}`);
      }
    });
    vp.querySelector('[data-send]').addEventListener('click', () => {
      const opened = list.children.length > 0;
      const ticked = [...list.querySelectorAll('input')].filter((b) => b.checked).length;
      const shared = opened ? ticked : folder.checked ? FILES.length : 0;
      status.textContent = `${shared} of ${FILES.length} files would be shared.`;
      // Wrong only when the whole folder shows as ticked and fewer files go.
      status.className = folder.checked && shared < FILES.length ? 'dk-bad' : 'dk-ok';
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
