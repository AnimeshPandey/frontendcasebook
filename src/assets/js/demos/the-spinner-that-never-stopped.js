import { wireToggleDemo } from './_demo-utils.js';

const LIMIT = 20;

const draw = (vp, cached) => {
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">A component that waits for a list. React renders it again from the start each time its promise resolves, and this demo does the same.</p>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-show>Show the list</button></p>
    <p class="dk-mt-8 dk-m-0 dk-p-8 dk-border dk-r-8 dk-fs-13 dk-lh-15" data-screen>Nothing yet.</p>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const button = vp.querySelector('[data-show]');
  const screen = vp.querySelector('[data-screen]');
  const status = vp.querySelector('[data-state]');
  let loads = 0;
  let kept;
  const load = () => {
    loads += 1;
    const promise = new Promise((resolve) => setTimeout(() => resolve('Invoices, Orders, Returns'), 100));
    promise.then((value) => { promise.value = value; });
    return promise;
  };
  const get = cached ? () => (kept ||= load()) : load;
  const render = () => {
    if (!screen.isConnected) return; // the demo was redrawn
    const promise = get(); // the component runs from its first line
    if (promise.value) {
      screen.textContent = promise.value;
      status.textContent = `${loads} load started and the list is on screen.`;
      status.className = 'dk-ok';
      return;
    }
    screen.textContent = 'Loading...';
    if (loads >= LIMIT) {
      status.textContent = `${loads} loads started and the list is not on screen. The demo stops here.`;
      status.className = 'dk-bad';
      return;
    }
    status.textContent = `Loads started: ${loads}`;
    status.className = '';
    promise.then(render); // try again when it resolves
  };
  button.addEventListener('click', () => {
    button.disabled = true;
    render();
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
