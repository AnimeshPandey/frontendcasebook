import { wireToggleDemo } from './_demo-utils.js';

const EVERY = 300;
const FOR = 3000;

const draw = (vp, chained) => {
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">An order board that keeps asking for news: every ${EVERY} ms, or, when fixed, ${EVERY} ms after each reply. The pretend server is slow, and slower still with more requests waiting.</p>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-start>Poll for 3 seconds</button></p>
    <p class="dk-mt-8 dk-m-0 dk-p-8 dk-border dk-r-8 dk-fs-13 dk-lh-15">Waiting for an answer now: <strong data-now>0</strong></p>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const button = vp.querySelector('[data-start]');
  const now = vp.querySelector('[data-now]');
  const status = vp.querySelector('[data-state]');
  button.addEventListener('click', () => {
    button.disabled = true;
    let waiting = 0;
    let most = 0;
    let asked = 0;
    let open = true;
    const ask = () => new Promise((resolve) => {
      asked += 1;
      waiting += 1;
      most = Math.max(most, waiting);
      now.textContent = waiting;
      setTimeout(() => {
        waiting -= 1;
        now.textContent = waiting;
        resolve();
        report();
      }, 500 + 300 * waiting);
    });
    const report = () => {
      if (open || waiting) return;
      status.textContent = `Asked ${asked} times in 3 seconds. At most ${most} ${most === 1 ? 'request was' : 'requests were'} waiting at once.`;
      status.className = most > 1 ? 'dk-bad' : 'dk-ok';
      button.disabled = false;
    };
    status.textContent = 'Polling...';
    status.className = '';
    let timer;
    const chain = async () => {
      await ask();
      if (open && now.isConnected) timer = setTimeout(chain, EVERY);
    };
    if (chained) chain();
    else timer = setInterval(() => (now.isConnected ? ask() : clearInterval(timer)), EVERY);
    setTimeout(() => {
      open = false;
      clearInterval(timer);
      report();
    }, FOR);
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
