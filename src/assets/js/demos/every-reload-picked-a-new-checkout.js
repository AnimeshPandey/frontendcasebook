import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const FLAG = 'checkout-test';
export const ARMS = [
  { name: 'control', weight: 50 },
  { name: 'new-checkout', weight: 25 },
  { name: 'new-checkout-v2', weight: 25 },
];
export const SHOPPERS = 1000;
export const LOADS = 1000;
export const SEED = 42;
export const FEMKE = 'user-1';
const n = (x) => x.toLocaleString('en-GB');

// Seeded stand-in for Math.random, so every run gives the book's numbers.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

export function fnv1a(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

export const bucket = (flag, user) => fnv1a(`${flag}:${user}`) % 10000;

export function variant(flag, user, arms = ARMS) {
  const total = arms.reduce((s, a) => s + a.weight, 0);
  let point = (bucket(flag, user) / 10000) * total;
  for (const a of arms) {
    if (point < a.weight) return a.name;
    point -= a.weight;
  }
  return arms.at(-1).name;
}

// The book's random arm: a fresh number mapped through the same weights.
export const pick = (fixed, user, rng) => variant(FLAG, fixed ? user : String(rng.next()));

const zero = () => Object.fromEntries(ARMS.map((a) => [a.name, 0]));
export const newRun = (fixed) => ({ fixed, rng: mulberry32(SEED), done: 0, views: zero(), people: zero(), changed: 0, rechecks: 0, mixed: 0 });

export function stepShopper(run) {
  const user = `user-${run.done++}`;
  const first = pick(run.fixed, user, run.rng);
  const seen = new Set([first]);
  run.views[first]++;
  for (let e = 1; e < LOADS; e++) {
    const v = pick(run.fixed, user, run.rng);
    run.views[v]++;
    seen.add(v);
    if (v !== first) run.changed++;
  }
  run.rechecks += LOADS - 1;
  for (const a of seen) run.people[a]++;
  if (seen.size > 1) run.mixed++;
  return run;
}

export function runExperiment(fixed) {
  const run = newRun(fixed);
  while (run.done < SHOPPERS) stepShopper(run);
  return run;
}

export function shares(counts) {
  const total = Object.values(counts).reduce((s, x) => s + x, 0);
  const planTotal = ARMS.reduce((s, a) => s + a.weight, 0);
  return ARMS.map((a) => ({ arm: a.name, plan: (100 * a.weight) / planTotal, actual: (100 * counts[a.name]) / total }));
}

export function split(users = 100000) {
  const counts = zero();
  for (let i = 0; i < users; i++) counts[variant(FLAG, `user-${i}`)]++;
  return shares(counts);
}

// Replays Femke's loads from the run: user-0 used the first 1,000 draws.
export function femkeLoads(fixed, count) {
  const rng = mulberry32(SEED);
  for (let i = 0; i < LOADS; i++) rng.next();
  return Array.from({ length: count }, () => pick(fixed, FEMKE, rng));
}

const MAX_LOADS = 10;
const CHUNK = 40;

function table(rows) {
  return `<table class="dk-collapse dk-w-full dk-mt-8 dk-fs-12 dk-tabular">
    <thead><tr class="dk-border-b"><th class="dk-text-left dk-p-4-6-4-0">Arm</th><th class="dk-text-right dk-p-4-6">Plan</th><th class="dk-text-right dk-p-4-6">Checkout views</th></tr></thead>
    <tbody>${rows.map((r) => `<tr class="dk-border-b"><td class="dk-mono dk-break dk-p-4-6-4-0">${r.arm}</td><td class="dk-text-right dk-p-4-6">${r.plan.toFixed(0)}%</td><td class="dk-text-right dk-p-4-6">${r.actual.toFixed(2)}%</td></tr>`).join('')}</tbody>
  </table>`;
}

function summary(run) {
  const people = Object.values(run.people).reduce((s, x) => s + x, 0);
  const head = `${n(run.changed)} of ${n(run.rechecks)} re-checks showed a shopper a different checkout from their first.`;
  const counted = `Counted as people, the three arms hold ${n(people)} shoppers out of ${n(SHOPPERS)}.`;
  if (!run.fixed) return `${status(head, 'bad')} ${n(run.mixed)} of ${n(SHOPPERS)} shoppers saw more than one checkout. The views still split almost exactly to plan. ${counted}`;
  const all = split();
  return `${status(head, 'ok')} ${n(run.mixed)} of ${n(SHOPPERS)} shoppers saw more than one checkout. ${counted} The views follow those ${n(SHOPPERS)} people, each counted ${n(LOADS)} times. Across all ${n(100000)} shoppers the hash puts ${all.map((r) => `${r.actual.toFixed(2)}%`).join(', ')} in the three arms.`;
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">A shop tests two new checkouts against the current one, split 50/25/25. ${fixed
      ? 'Every page load hashes the flag key and the shopper\'s id, and picks the arm from that number.'
      : 'Every page load draws a new random number and picks the arm from that.'}</p>
    <div class="dk-border dk-r-8 dk-p-10 dk-mt-8">
      <p class="dk-m-0 dk-fs-13 dk-lh-15">Femke, shopper <span class="dk-mono">${FEMKE}</span>, is paying for an order and reloads the checkout.</p>
      <div class="dk-mt-8">${btn('Reload the checkout', 'data-reload')}</div>
      <ol class="dk-list-none dk-m-t8 dk-p-0 dk-flex dk-wrap dk-gap-6 dk-fs-12" data-loads aria-label="Femke's page loads"></ol>
      <p class="dk-m-t8 dk-fs-13 dk-lh-15" data-femke role="status"></p>
    </div>
    <div class="dk-mt-12 dk-border-t dk-p-8-0">
      <p class="dk-m-0 dk-fs-13 dk-lh-15">The whole test: ${n(SHOPPERS)} shoppers load the checkout ${n(LOADS)} times each, and the dashboard counts checkout views.</p>
      <div class="dk-mt-8">${btn('Run the experiment', 'data-run', true)}</div>
      <p class="dk-m-t8 dk-fs-12 dk-muted" data-progress></p>
      <p class="dk-m-t8 dk-fs-13 dk-lh-15 dk-break" data-out role="status"></p>
      <div data-table></div>
    </div>`;
  const $ = (s) => vp.querySelector(s);
  let loads = [];
  $('[data-reload]').addEventListener('click', (e) => {
    const count = loads.length >= MAX_LOADS ? 1 : loads.length + 1;
    loads = femkeLoads(fixed, count);
    const first = loads[0];
    const changed = loads.slice(1).filter((v) => v !== first).length;
    const seen = new Set(loads).size;
    $('[data-loads]').innerHTML = loads.map((v, i) => `<li class="dk-border dk-r-6 dk-p-4-6 dk-break">${i + 1}: <span class="dk-mono">${v}</span>${i && v !== first ? ' <span class="dk-bad">changed</span>' : ''}</li>`).join('');
    const last = `Load ${count} showed ${loads[count - 1]}.`;
    $('[data-femke]').innerHTML = count === 1
      ? `${last} Reload to see the next load.`
      : `${last} ${status(`${changed} of ${count - 1} reloads gave her a different checkout from her first, ${first}.`, changed ? 'bad' : 'ok')} She has seen ${seen === 1 ? 'one checkout' : `${seen} different checkouts`}.`;
    e.currentTarget.textContent = count === MAX_LOADS ? 'Start her visit again' : 'Reload the checkout';
  });
  let running = false;
  $('[data-run]').addEventListener('click', async () => {
    if (running) return;
    running = true;
    const out = $('[data-out]');
    const progress = $('[data-progress]');
    out.textContent = 'Running the experiment.';
    $('[data-table]').innerHTML = '';
    const run = newRun(fixed);
    while (run.done < SHOPPERS) {
      for (let k = 0; k < CHUNK && run.done < SHOPPERS; k++) stepShopper(run);
      progress.textContent = `Checked ${n(run.done)} of ${n(SHOPPERS)} shoppers.`;
      await new Promise((r) => setTimeout(r));
      if (!out.isConnected) return;
    }
    progress.textContent = '';
    out.innerHTML = summary(run);
    $('[data-table]').innerHTML = table(shares(run.views));
    running = false;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
