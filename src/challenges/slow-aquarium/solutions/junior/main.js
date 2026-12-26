import { classify } from './classify.js';

const tank = document.querySelector('#tank');
const info = document.querySelector('#info');
const report = document.querySelector('#report');
const progress = document.querySelector('#progress');
const countButton = document.querySelector('#census');
const KINDS = ['🐟', '🐠', '🐡'];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const fish = [];
let seed = 1;
let width = tank.clientWidth;
let fishWidth = 0;

class Fish {
  constructor() {
    this.seed = seed++;
    this.kind = KINDS[this.seed % 3];
    this.speed = 0.5 + (this.seed % 5) / 4;
    this.el = document.createElement('div');
    this.el.className = 'fish';
    this.el.textContent = this.kind;
    this.el.dataset.kind = this.seed % 3;
    this.el.style.top = (this.seed * 53) % 60 + 'px';
    tank.append(this.el);
    fishWidth ||= this.el.offsetWidth;
    this.x = Math.min((this.seed * 37) % 300, width - fishWidth);
    this.draw();
  }
  swim(step) {
    this.x += this.speed * step;
    if (this.x > width - fishWidth || this.x < 0) {
      this.speed *= -1;
      this.el.classList.toggle('back');
      this.x = Math.max(0, Math.min(this.x, width - fishWidth));
    }
    this.draw();
  }
  draw() {
    this.el.style.transform = `translateX(${this.x}px)`;
  }
  stop() {
    this.el.remove();
  }
}

// One loop for every fish, and only while someone can see them move.
let frame = 0;
let last = 0;
function loop(now) {
  const step = Math.min(now - last, 50) / 16;
  last = now;
  for (const f of fish) f.swim(step);
  frame = requestAnimationFrame(loop);
}
function wake() {
  const move = fish.length > 0 && !document.hidden && !calm.matches;
  if (move && !frame) {
    last = performance.now();
    frame = requestAnimationFrame(loop);
  } else if (!move && frame) {
    cancelAnimationFrame(frame);
    frame = 0;
  }
}
document.addEventListener('visibilitychange', wake);
calm.addEventListener('change', wake);

new ResizeObserver(([entry]) => {
  width = entry.contentRect.width;
  for (const f of fish) {
    f.x = Math.min(f.x, width - fishWidth);
    f.draw();
  }
}).observe(tank);

function changed() {
  info.textContent = `${fish.length} fish`;
  tank.setAttribute('aria-label', `Fish tank with ${fish.length} fish`);
  wake();
}

document.querySelector('#add').addEventListener('click', () => {
  for (let i = 0; i < 10; i++) fish.push(new Fish());
  changed();
});

document.querySelector('#remove').addEventListener('click', () => {
  for (const f of fish.splice(0, 10)) f.stop();
  changed();
});

const nextFrame = () => new Promise((done) => requestAnimationFrame(done));
let counting = null;

async function count(signal) {
  const list = [...fish];
  if (!list.length) {
    report.textContent = 'There are no fish to count.';
    return;
  }
  progress.textContent = `Counting ${list.length} fish.`;
  const kinds = new Map();
  for (let i = 0; i < list.length; i++) {
    if (signal.aborted) return;
    kinds.set(list[i], classify(list[i]));
    if (i + 1 === Math.ceil(list.length / 2)) progress.textContent = 'Half way.';
    if (i % 8 === 7) await nextFrame();
  }
  const here = new Set(fish);
  const counts = {};
  let total = 0;
  for (const [f, kind] of kinds) {
    if (!here.has(f)) continue;
    counts[kind] = (counts[kind] ?? 0) + 1;
    total += 1;
  }
  report.textContent = `${Object.entries(counts).map(([kind, n]) => `${kind} ${n}`).join('  ')} (counted ${total} fish)`;
  progress.textContent = 'Count finished.';
}

countButton.addEventListener('click', async () => {
  if (counting) {
    counting.abort();
    progress.textContent = 'Count cancelled.';
    return;
  }
  counting = new AbortController();
  countButton.textContent = 'Cancel';
  await count(counting.signal);
  counting = null;
  countButton.textContent = 'Count by kind';
});

changed();
