import { wireToggleDemo } from './_demo-utils.js';

const LONG = 'Thanks for the notes.\nI checked the dates.\nTwo are wrong.\nThe venue is booked.\nSending a new list.';

export function initDemo(root) {
  // A real textarea that resizes itself on every change.
  const draw = (vp, reset) => {
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15"><label>Your reply<br><textarea rows="1" cols="24"></textarea></label></p>
      <p class="dk-mt-8 dk-m-0"><button type="button" data-long>Paste a long reply</button>
      <button type="button" data-short>Delete most of it</button></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    const box = vp.querySelector('textarea');
    const status = vp.querySelector('[data-state]');
    Object.assign(box.style, { boxSizing: 'border-box', border: '0', outline: '1px solid', padding: '6px', font: 'inherit', maxWidth: '100%', resize: 'none' });
    let first = 0;
    const grow = () => {
      first ||= box.offsetHeight;
      if (reset) box.style.height = 'auto';
      box.style.height = `${box.scrollHeight}px`;
      const extra = box.offsetHeight > first && box.value.split('\n').length === 1;
      status.textContent = `The box is ${box.offsetHeight}px tall.` + (extra ? ' It kept the space of the text you deleted.' : '');
      status.className = extra ? 'dk-bad' : 'dk-ok';
    };
    box.addEventListener('input', grow);
    const put = (value) => () => { if (!first) first = box.offsetHeight; box.value = value; grow(); };
    vp.querySelector('[data-long]').addEventListener('click', put(LONG));
    vp.querySelector('[data-short]').addEventListener('click', put('Thanks.'));
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
