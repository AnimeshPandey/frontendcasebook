import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  function setup(vp, hashed) {
    const filename = hashed ? 'app.a3f8c1.js' : 'app.js';
    vp.innerHTML = `<div class="dk-p-14-16">
<p class="dk-fs-11 dk-faint dk-m-b10">
  ${hashed ? '✓ app.<hash>.js, cached forever, invalidated by renaming' : '✗ app.js, same name every deploy, short cache window'}
</p>
<div class="dk-flex dk-gap-8 dk-items-center dk-wrap dk-mb-12">
  <button class="dk-btn dk-btn--primary dk-nowrap" id="cbk-cc-load">Simulate page load</button>
  <button class="dk-btn dk-nowrap" id="cbk-cc-deploy">Simulate deploy</button>
</div>
<div class="dk-fs-12 dk-mono dk-faint dk-p-8-10 dk-bg-surface-2 dk-border dk-r-6 dk-min-h-90 dk-pre-line" id="cbk-cc-log">Click "Simulate page load" a few times, then "Simulate deploy."</div>
</div>`;

    let currentFile = filename;
    let visitCount = 0;
    let deployed = false;
    const log = vp.querySelector('#cbk-cc-log');
    const lines = [];

    function push(line) {
      lines.push(line);
      if (log) log.textContent = lines.slice(-6).join('\n');
    }

    vp.querySelector('#cbk-cc-load').addEventListener('click', () => {
      visitCount++;
      if (hashed) {
        if (visitCount === 1 || deployed) {
          push(`Visit ${visitCount}: GET ${currentFile} → 200 (network)`);
          deployed = false;
        } else {
          push(`Visit ${visitCount}: GET ${currentFile} → cached, 0 bytes over the wire`);
        }
      } else {
        if (deployed && visitCount > 1) {
          push(`Visit ${visitCount}: GET ${currentFile} → 200 (SERVED FROM CACHE. This is the OLD code, deploy already happened)`);
        } else {
          push(`Visit ${visitCount}: GET ${currentFile} → 200 (network, cache window still short)`);
        }
      }
    });

    vp.querySelector('#cbk-cc-deploy').addEventListener('click', () => {
      deployed = true;
      if (hashed) {
        currentFile = 'app.9c21be.js';
        push(`, Deploy shipped, new hashed filename: ${currentFile}, `);
      } else {
        push(`, Deploy shipped, filename unchanged (${currentFile}), old copy may still be cached: `);
      }
    });
  }

  wireToggleDemo(root, {
    renderBroken: vp => setup(vp, false),
    renderFixed: vp => setup(vp, true),
  });
}
