import { classify } from './classify.js';

const tank = document.querySelector('#tank');
const info = document.querySelector('#info');
const report = document.querySelector('#report');
const KINDS = ['🐟', '🐠', '🐡'];
let fish = [];
let seed = 1;

class Fish {
  constructor() {
    this.seed = seed++;
    this.kind = KINDS[this.seed % 3];
    this.x = (this.seed * 37) % 300;
    this.speed = 0.5 + (this.seed % 5) / 4;
    this.el = document.createElement('div');
    this.el.className = 'fish';
    this.el.textContent = this.kind;
    this.el.dataset.kind = this.seed % 3;
    this.el.style.top = (this.seed * 53) % 60 + 'px';
    tank.append(this.el);
    this.timer = setInterval(() => this.swim(), 16);
    window.addEventListener('resize', () => this.stayInside());
  }
  swim() {
    this.x += this.speed;
    this.el.style.left = this.x + 'px';
    if (this.x > tank.offsetWidth - this.el.offsetWidth || this.x < 0) {
      this.speed *= -1;
      this.el.classList.toggle('back');
    }
  }
  stayInside() {
    this.x = Math.min(this.x, tank.offsetWidth - this.el.offsetWidth);
  }
}

document.querySelector('#add').addEventListener('click', () => {
  for (let i = 0; i < 10; i++) fish.push(new Fish());
  info.textContent = fish.length + ' fish';
});

document.querySelector('#remove').addEventListener('click', () => {
  for (const f of fish.slice(0, 10)) f.el.remove();
  info.textContent = document.querySelectorAll('.fish').length + ' fish';
});

document.querySelector('#census').addEventListener('click', () => {
  const counts = {};
  for (const f of fish) {
    const kind = classify(f);
    counts[kind] = (counts[kind] ?? 0) + 1;
  }
  report.textContent = Object.entries(counts).map(([k, n]) => `${k} ${n}`).join('  ');
});
