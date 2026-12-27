import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const PHOTOS = ['beach.jpg', 'dog.jpg', 'cake.jpg'];

// Returns the log in the order things really happen. Smaller files finish first.
export async function run(fixed, onLine, pause = wait) {
  const upload = async (name, i) => { await pause(600 - i * 150); onLine(`uploaded ${name}`); };
  if (fixed) await Promise.all(PHOTOS.map(upload));
  else PHOTOS.forEach(async (name, i) => { await upload(name, i); });
  onLine('All done!');
}

export function initDemo(root) {
  let turn = 0;

  const draw = (vp, fixed) => {
    turn += 1;
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">Three photos to upload, then a success message.</p>
      <div class="dk-mt-8">${btn('Upload photos', 'data-go', true)}</div>
      <ol class="dk-mt-10 dk-fs-13 dk-lh-15" data-log></ol>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    vp.querySelector('button[data-go]').addEventListener('click', async () => {
      const mine = (turn += 1);
      const log = vp.querySelector('[data-log]');
      const out = vp.querySelector('[data-out]');
      log.innerHTML = '';
      out.textContent = '';
      let finished = 0;
      await run(fixed, (line) => {
        if (mine !== turn) return;
        log.insertAdjacentHTML('beforeend', `<li>${line}</li>`);
        if (line !== 'All done!') finished += 1;
        else out.innerHTML = finished === PHOTOS.length
          ? '<strong class="dk-ok">The message came after all three uploads.</strong>'
          : `<strong class="dk-bad">The message said done with ${finished} of 3 uploaded.</strong>`;
      });
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
