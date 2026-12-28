import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

const open = (name, version, onBlocked) => new Promise((resolve, reject) => {
  const request = indexedDB.open(name, version);
  request.onblocked = onBlocked;
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

let run = 0;

// The first connection stands in for a tab that was open before the release.
export async function release(listens) {
  const name = `casebook-demo-upgrade-${Date.now()}-${run++}`;
  const old = await open(name, 1);
  if (listens) old.onversionchange = () => old.close();
  let blocked = false;
  // Without this close the request would wait for as long as the old tab lives.
  const next = await open(name, 2, () => {
    blocked = true;
    old.close();
  });
  next.close();
  indexedDB.deleteDatabase(name);
  return blocked;
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">An old tab holds version 1. The new release asks for version 2.</p>
      <div class="dk-mt-8">${btn('Open the new version', 'data-open', true)}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const out = vp.querySelector('[data-out]');
    const button = vp.querySelector('[data-open]');
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        const blocked = await release(fixed);
        out.innerHTML = blocked
          ? 'The new version was <strong class="dk-bad">blocked</strong>. It opened only when the old tab closed.'
          : 'The new version opened <strong class="dk-ok">at once</strong>. The old tab closed its connection.';
      } catch {
        out.textContent = 'This browser is not letting the page use IndexedDB.';
      }
      button.disabled = false;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
