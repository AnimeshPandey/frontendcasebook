import { wireToggleDemo } from './_demo-utils.js';

const TICK = 700;
let teardown = null;

// Minimal hooks model: per-render closures and Object.is bail-out, like React.
function createRoot(Component) {
  const slots = [];
  let cursor = 0;
  let queued = [];
  const render = () => {
    cursor = 0;
    queued = [];
    Component({ useState, useEffect });
    queued.forEach((run) => run());
  };
  function useState(initial) {
    const i = cursor++;
    if (!(i in slots)) slots[i] = initial;
    const set = (next) => {
      const value = typeof next === 'function' ? next(slots[i]) : next;
      if (Object.is(value, slots[i])) return;
      slots[i] = value;
      render();
    };
    return [slots[i], set];
  }
  function useEffect(effect, deps) {
    const i = cursor++;
    const prev = slots[i];
    if (prev && deps && deps.every((d, j) => Object.is(d, prev.deps[j]))) return;
    queued.push(() => {
      prev?.cleanup?.();
      slots[i] = { deps, cleanup: effect() };
    });
  }
  render();
  return () => slots.forEach((s) => s?.cleanup?.());
}

const CODE = {
  broken: `useEffect(() => {
  const id = setInterval(() => {
    setCount(count + 1);   // count from render 1
  }, ${TICK});
  return () => clearInterval(id);
}, []);`,
  fixed: `useEffect(() => {
  const id = setInterval(() => {
    setCount(c => c + 1);  // React passes the current value
  }, ${TICK});
  return () => clearInterval(id);
}, []);`,
};

function setup(vp, mode) {
  teardown?.();
  teardown = null;
  vp.innerHTML = `
    <pre class="dk-m-b12 dk-fs-12 dk-lh-15 dk-bg-surface-2 dk-p-10-12 dk-r-8 dk-overflow-x-auto"><code>${CODE[mode].replace(/</g, '&lt;')}</code></pre>
    <div class="dk-flex dk-items-center dk-gap-16 dk-wrap dk-mb-10">
      <span class="dk-ff-serif-georgia-serif dk-fs-40 dk-lh-1 dk-ink" id="cbk-scu-count">0</span>
      <span class="dk-fs-12-5 dk-muted">seconds online<br><span id="cbk-scu-meta">renders 0 · effect runs 0</span></span>
      <button type="button" id="cbk-scu-start" class="case-demo__btn">Start</button>
    </div>
    <ol class="dk-m-0 dk-p-0 dk-list-none dk-fs-12-5 dk-mono dk-muted dk-min-h-96" id="cbk-scu-log"></ol>`;

  const countEl = vp.querySelector('#cbk-scu-count');
  const meta = vp.querySelector('#cbk-scu-meta');
  const log = vp.querySelector('#cbk-scu-log');
  const btn = vp.querySelector('#cbk-scu-start');
  let renders = 0;
  let effectRuns = 0;
  let ticks = 0;

  const push = (msg, bad) => {
    const li = document.createElement('li');
    li.textContent = msg;
    if (bad) { li.style.color = 'var(--casebook-critical)'; li.dataset.mark = 'bad'; }
    log.append(li);
    while (log.children.length > 5) log.firstElementChild.remove();
  };

  function Ticker({ useState, useEffect }) {
    const [count, setCount] = useState(0);
    renders++;
    countEl.textContent = String(count);
    meta.textContent = `renders ${renders} · effect runs ${effectRuns}`;
    useEffect(() => {
      effectRuns++;
      const id = setInterval(() => {
        ticks++;
        if (ticks > 30) { clearInterval(id); push('stopped after 30 ticks'); return; }
        if (mode === 'broken') {
          push(`tick ${ticks}: callback sees count = ${count}, sets ${count + 1}`, ticks > 1);
          setCount(count + 1);
        } else {
          setCount((c) => {
            push(`tick ${ticks}: updater gets c = ${c}, returns ${c + 1}`);
            return c + 1;
          });
        }
        meta.textContent = `renders ${renders} · effect runs ${effectRuns}`;
      }, TICK);
      return () => clearInterval(id);
    }, []);
  }

  btn.addEventListener('click', () => {
    teardown?.();
    renders = 0; effectRuns = 0; ticks = 0;
    log.innerHTML = '';
    teardown = createRoot(Ticker);
    btn.textContent = 'Restart';
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
