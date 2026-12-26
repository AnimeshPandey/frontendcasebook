import { classify } from './classify.js';

const KINDS = ['🐟', '🐠', '🐡'];
const nextFrame = () => new Promise((done) => requestAnimationFrame(done));

// Every reason the fish should rest, in one place. The loop runs only when there is none.
export const restReasons = ({ count, hidden, calm }) => [
  !count && 'there are no fish',
  hidden && 'nobody can see the tank',
  calm && 'reduced motion is on',
].filter(Boolean);

function createTank(el, { onChange }) {
  const fish = [];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let seed = 1;
  let width = el.clientWidth;
  let size = 0;
  let frame = 0;
  let last = 0;

  const draw = (f) => { f.el.style.transform = `translateX(${f.x}px)`; };

  function step(now) {
    const scale = Math.min(now - last, 50) / 16;
    last = now;
    for (const f of fish) {
      f.x += f.speed * scale;
      if (f.x < 0 || f.x > width - size) {
        f.speed = -f.speed;
        f.el.classList.toggle('back');
        f.x = Math.max(0, Math.min(f.x, width - size));
      }
      draw(f);
    }
    frame = requestAnimationFrame(step);
  }

  function wake() {
    const reasons = restReasons({ count: fish.length, hidden: document.hidden, calm: calm.matches });
    const move = reasons.length === 0;
    if (move && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    } else if (!move && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    return reasons;
  }

  document.addEventListener('visibilitychange', wake);
  calm.addEventListener('change', () => onChange(fish.length, wake()));
  new ResizeObserver(([entry]) => {
    width = entry.contentRect.width;
    for (const f of fish) {
      f.x = Math.min(f.x, width - size);
      draw(f);
    }
  }).observe(el);

  return {
    get fish() { return fish; },
    add(n) {
      for (let i = 0; i < n; i++) {
        const id = seed++;
        const f = { id, kind: KINDS[id % 3], speed: 0.5 + (id % 5) / 4, x: 0, el: document.createElement('div') };
        f.el.className = 'fish';
        f.el.textContent = f.kind;
        f.el.dataset.kind = KINDS.indexOf(f.kind);
        f.el.style.top = `${(id * 53) % 60}px`;
        el.append(f.el);
        size ||= f.el.offsetWidth;
        f.x = Math.min((id * 37) % 300, width - size);
        draw(f);
        fish.push(f);
      }
      onChange(fish.length, wake());
    },
    removeOldest(n) {
      for (const f of fish.splice(0, n)) f.el.remove();
      onChange(fish.length, wake());
    },
  };
}

// Small bites with a frame between them, so the fish swim and the buttons answer.
async function census(list, signal, onHalf) {
  const kinds = new Map();
  for (let i = 0; i < list.length; i++) {
    if (signal.aborted) return null;
    kinds.set(list[i], classify({ seed: list[i].id, kind: list[i].kind }));
    if (i + 1 === Math.ceil(list.length / 2)) onHalf();
    if (i % 8 === 7) await nextFrame();
  }
  return kinds;
}

const tankEl = document.querySelector('#tank');
const info = document.querySelector('#info');
const report = document.querySelector('#report');
const progress = document.querySelector('#progress');
const countButton = document.querySelector('#census');

const tank = createTank(tankEl, {
  onChange(n, reasons) {
    const calm = reasons.includes('reduced motion is on');
    info.textContent = `${n} fish${n && calm ? ', resting because reduced motion is on' : ''}`;
    tankEl.setAttribute('aria-label', `Fish tank with ${n} fish`);
  },
});

document.querySelector('#add').addEventListener('click', () => tank.add(10));
document.querySelector('#remove').addEventListener('click', () => tank.removeOldest(10));

let counting = null;
countButton.addEventListener('click', async () => {
  if (counting) {
    counting.abort();
    progress.textContent = 'Count cancelled.';
    return;
  }
  const list = [...tank.fish];
  if (!list.length) {
    report.textContent = 'There are no fish to count.';
    return;
  }
  counting = new AbortController();
  countButton.textContent = 'Cancel';
  progress.textContent = `Counting ${list.length} fish.`;
  const kinds = await census(list, counting.signal, () => { progress.textContent = 'Half way.'; });
  counting = null;
  countButton.textContent = 'Count by kind';
  if (!kinds) return;
  const here = new Set(tank.fish);
  const counts = new Map();
  for (const [f, kind] of kinds) if (here.has(f)) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  report.textContent = `${[...counts].map(([kind, n]) => `${kind} ${n}`).join('  ')} (counted ${total} fish)`;
  progress.textContent = 'Count finished.';
});

tank.add(0);
