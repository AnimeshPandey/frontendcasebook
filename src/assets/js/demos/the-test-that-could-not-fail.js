import { wireToggleDemo } from './_demo-utils.js';

// The code under test. It should return 100 and returns 90.
const total = () => new Promise((done) => setTimeout(() => done(90), 300));

const draw = (vp, awaited) => {
  vp.innerHTML = `<p class="dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-run>Run the test</button></p>
    <ol class="dk-mt-8 dk-fs-13 dk-lh-15" data-log aria-label="Runner output"></ol>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const log = vp.querySelector('[data-log]');
  const status = vp.querySelector('[data-state]');
  const add = (line) => { const item = document.createElement('li'); item.textContent = line; log.append(item); };
  let running = false;
  vp.querySelector('[data-run]').addEventListener('click', async () => {
    if (running) return;
    running = true;
    log.textContent = '';
    status.textContent = 'Running.';
    status.className = '';
    let check;
    const checkTotal = () => {
      check = total().then((value) => { if (value !== 100) throw new Error(`expected 100, got ${value}`); });
      return check;
    };
    const test = awaited ? async () => { await checkTotal(); } : () => { checkTotal(); };
    let passed = true;
    try {
      await test(); // a runner waits only for what the test hands back
      add('PASS total includes tax');
    } catch (error) {
      passed = false;
      add(`FAIL total includes tax: ${error.message}`);
    }
    if (!awaited) {
      try { await check; } catch (error) { add(`Later, after the result: ${error.message}`); }
    }
    status.textContent = passed ? 'The test passed. Its check failed afterwards.' : 'The test failed, as it should.';
    status.className = passed ? 'dk-bad' : 'dk-ok';
    running = false;
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
