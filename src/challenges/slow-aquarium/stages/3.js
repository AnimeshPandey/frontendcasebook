import { classify } from './classify.js';

const tank = document.querySelector('#tank');
const info = document.querySelector('#info');
const report = document.querySelector('#report');
const KINDS = ['🐟', '🐠', '🐡'];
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

let frame = 0;
let last = 0;
function loop(now) {
  const step = Math.min(now - last, 50) / 16;
  last = now;
  for (const f of fish) f.swim(step);
  frame = requestAnimationFrame(loop);
}
function wake() {
  const move = fish.length > 0;
  if (move && !frame) {
    last = performance.now();
    frame = requestAnimationFrame(loop);
  } else if (!move && frame) {
    cancelAnimationFrame(frame);
    frame = 0;
  }
}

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

const countButton = document.querySelector('#census');
const progress = document.createElement('p');
progress.setAttribute('role', 'status');
document.querySelector('main').append(progress);
const nextFrame = () => new Promise((done) => requestAnimationFrame(done));

function show(kindsOfFish) {
  const counts = {};
  for (const kind of kindsOfFish) counts[kind] = (counts[kind] ?? 0) + 1;
  report.textContent = `${Object.entries(counts).map(([kind, n]) => `${kind} ${n}`).join('  ')} (counted ${kindsOfFish.length} fish)`;
  progress.textContent = 'Count finished.';
}

async function census(signal) {
  const kinds = new Map();
  /* blocks */
}

let counting = null;
countButton.addEventListener('click', async () => {
  if (counting) {
    counting.abort();
    progress.textContent = 'Count cancelled.';
    return;
  }
  if (!fish.length) {
    report.textContent = 'There are no fish to count.';
    return;
  }
  counting = new AbortController();
  countButton.textContent = 'Cancel';
  progress.textContent = `Counting ${fish.length} fish.`;
  await census(counting.signal);
  counting = null;
  countButton.textContent = 'Count by kind';
});

changed();
