import { wireToggleDemo } from './_demo-utils.js';

const FILES = ['roadmap.pdf', 'salaries.xlsx', 'menu.txt'];
// Stands in for a permission check that asks a server.
const canView = async (file) => file !== 'salaries.xlsx';

export function initDemo(root) {
  const draw = (vp, awaitFirst) => {
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">All files: ${FILES.join(', ')}</p>
      <button type="button" class="dk-btn dk-mt-8" data-run>List my files</button>
      <ul class="dk-mt-8 dk-fs-13 dk-lh-15" data-rows></ul>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state>Not listed yet</strong></p>`;
    const list = vp.querySelector('[data-rows]');
    const state = vp.querySelector('[data-state]');
    vp.querySelector('[data-run]').addEventListener('click', async () => {
      let mine;
      if (awaitFirst) {
        const allowed = await Promise.all(FILES.map(canView));
        mine = FILES.filter((_, i) => allowed[i]);
      } else {
        mine = FILES.filter(async (file) => await canView(file));
      }
      list.replaceChildren(...mine.map((name) => Object.assign(document.createElement('li'), { textContent: name })));
      state.textContent = `${mine.length} of ${FILES.length} files listed`;
      state.className = mine.length === 2 ? 'dk-ok' : 'dk-bad';
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
