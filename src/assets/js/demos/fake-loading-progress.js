import { wireToggleDemo } from './_demo-utils.js';

const SECONDS = 5.5;
const P = Math.PI;

// Harrison et al. 2007, Table 1. Groups are the paper's own three clusters.
export const BARS = [
  { name: 'Slow wavy', does: 'three big steps with pauses', group: 'slower', f: (x) => x + Math.sin(x * P * 5) / 20 },
  { name: 'Fast wavy', does: 'many small jerks', group: 'slower', f: (x) => x + Math.sin(x * P * 20) / 80 },
  { name: 'Late pause', does: 'stalls around 75%', group: 'slower', f: (x) => x + (1 - Math.sin(x * P * 2 + P / 2)) / 8 },
  { name: 'Steady', does: 'same pace all the way', group: 'same', f: (x) => x },
  { name: 'Early pause', does: 'stalls around 25%', group: 'same', f: (x) => x - (1 - Math.sin(x * P * 2 + P / 2)) / 8 },
  { name: 'Slows down', does: 'fast, then slower', group: 'same', f: (x) => 1 - (1 - x) ** 1.5 },
  { name: 'Slows down a lot', does: 'rushes, then crawls', group: 'same', f: (x) => 1 - (1 - x) ** 3 },
  { name: 'Speeds up', does: 'slow, then faster', group: 'faster', f: (x) => (x + (1 - x) * 0.03) ** 2 },
  { name: 'Speeds up a lot', does: 'crawls, then rushes', group: 'faster', f: (x) => (x + (1 - x) / 2) ** 8 },
];
const GROUPS = [['slower', 'Felt slower than the steady bar'], ['same', 'Felt about the same'], ['faster', 'Felt faster']];
const bar = (name) => BARS.find((b) => b.name === name);

// 22 people compared these two. The mean score was 0.27 in favour of the steady bar.
export const PAIR = { people: 22, score: 0.27 };
export const lead = Math.round(PAIR.people * PAIR.score);

const curve = (f) => Array.from({ length: 61 }, (_, i) => `${(i / 60 * 56).toFixed(1)},${(30 - f(i / 60) * 28).toFixed(1)}`).join(' ');
const spark = (b) => `<svg class="dk-flex-none dk-border-left-1-solid-border dk-border-b" viewBox="0 0 56 32" width="56" height="32" aria-hidden="true"><polyline points="${curve(b.f)}" fill="none" stroke="var(--casebook-accent)" stroke-width="2"/></svg>`;
const BTN = 'padding:8px 14px;min-height:44px;border:1px solid var(--casebook-border);border-radius:7px;background:var(--casebook-surface-2);color:var(--casebook-ink);font:inherit;font-size:13px;cursor:pointer;';
const SMALL = 'margin:0 0 10px;font-size:13px;line-height:1.55;color:var(--casebook-ink-muted);';

const track = (id) => `<div class="dk-mb-12">
  <div class="dk-flex dk-between dk-fs-13 dk-ink dk-mb-4"><span>Upload ${id}</span><span class="dk-tabular" data-pct="${id}">waiting</span></div>
  <div class="dk-h-12 dk-r-6 dk-bg-border dk-overflow-hidden" role="progressbar" aria-label="Upload ${id}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-track="${id}"><div class="dk-h-full dk-w-full dk-transform-scalex-0 dk-transform-origin-left dk-bg-accent"></div></div>
</div>`;

export function initDemo(root) {
  let run = 0;
  const reduced = () => (window.CasebookPrefs ? window.CasebookPrefs.reducedMotion() : matchMedia('(prefers-reduced-motion: reduce)').matches);

  function play(vp, id, f, token) {
    return new Promise((done) => {
      const el = vp.querySelector(`[data-track="${id}"]`);
      const pct = vp.querySelector(`[data-pct="${id}"]`);
      const t0 = performance.now();
      (function tick() {
        if (token !== run || !el.isConnected) return;
        const x = Math.min(1, (performance.now() - t0) / (SECONDS * 1000));
        const shown = f(reduced() && x < 1 ? Math.floor(x * 11) / 11 : x);
        const n = Math.round(shown * 100);
        el.firstElementChild.style.transform = `scaleX(${shown})`;
        el.setAttribute('aria-valuenow', n);
        pct.textContent = x < 1 ? `${n}%` : 'done';
        if (x < 1) requestAnimationFrame(tick); else done();
      })();
    });
  }

  function renderGuess(vp) {
    run++;
    vp.innerHTML = `<div class="dk-p-14-16">
      <p class="dk-m-b10 dk-fs-13 dk-lh-1-55 dk-muted">Two uploads run one after the other. Watch both, then say which one felt faster.</p>
      ${track('A')}${track('B')}
      <div class="dk-flex dk-wrap dk-gap-8" data-ask><button class="dk-btn" type="button" data-play>Play both</button><button type="button" data-skip style="${BTN}background:none;border-color:transparent;text-decoration:underline;">Skip, just show me</button></div>
      <p data-live aria-live="polite" style="${SMALL}margin:10px 0 0;"></p>
      <div class="dk-outline-offset-4" data-result tabindex="-1"></div>
    </div>`;
    const ask = vp.querySelector('[data-ask]');
    const live = vp.querySelector('[data-live]');

    const start = async () => {
      const token = ++run;
      ask.querySelector('[data-play]').disabled = true;
      live.textContent = 'Playing A, then B.';
      await play(vp, 'A', bar('Late pause').f, token);
      await play(vp, 'B', bar('Steady').f, token);
      ask.innerHTML = [['a', 'A felt faster'], ['b', 'B felt faster'], ['same', 'Both the same']].map(([k, label]) => `<button class="dk-btn" type="button" data-guess="${k}">${label}</button>`).join('');
      live.textContent = 'Both are done. Which one felt faster?';
      ask.querySelectorAll('[data-guess]').forEach((b) => b.addEventListener('click', () => reveal(vp, b.textContent)));
    };
    vp.querySelector('[data-play]').addEventListener('click', start);
    vp.querySelector('[data-skip]').addEventListener('click', () => reveal(vp, ''));
  }

  function reveal(vp, guess) {
    run++;
    vp.querySelector('[data-ask]').innerHTML = `<button class="dk-btn" type="button" data-again>Start again</button>`;
    vp.querySelector('[data-again]').addEventListener('click', () => { renderGuess(vp); vp.querySelector('[data-play]').focus(); });
    vp.querySelector('[data-live]').textContent = '';
    const out = vp.querySelector('[data-result]');
    out.innerHTML = `<p class="dk-fs-16 dk-lh-1-45 dk-m-14-0-8 dk-ink"><strong>Both took ${SECONDS} seconds.</strong>${guess ? ` You said: ${guess}.` : ''}</p>
      <p class="dk-m-b10 dk-fs-13 dk-lh-1-55 dk-muted">A stalled around 75%. B moved at one pace. In the study, ${PAIR.people} people compared these two, and ${lead} more chose the steady bar than the stalling one. That gap is too small to prove anything alone, so look at all nine bars they compared:</p>
      ${GROUPS.map(([g, title]) => `<p class="dk-m-14-0-6 dk-fs-13 dk-fw-700 dk-ink">${title}</p><ul class="dk-list-none dk-m-0 dk-p-0 dk-grid dk-cols-repeat-auto-fill-minmax-190-1fr dk-gap-8-14">${BARS.filter((b) => b.group === g).map((b) => `<li class="dk-flex dk-gap-10 dk-items-center dk-fs-13 dk-lh-1-35 dk-ink">${spark(b)}<span>${b.name}<br><span class="dk-muted">${b.does}</span></span></li>`).join('')}</ul>`).join('')}
      <p class="dk-m-b10 dk-fs-13 dk-lh-1-55 dk-muted dk-mt-14">Each small chart runs left to right in time, and up is more done. The three slower bars are the only ones that pause near the end.</p>
      <p class="dk-m-b10 dk-fs-13 dk-lh-1-55 dk-muted"><strong>What to do:</strong> a stall near the end costs you. If you can't tell how much is left, don't show a number.</p>
      <p class="dk-m-b10 dk-fs-13 dk-lh-1-55 dk-muted dk-mb-0">Limits: ${PAIR.people} people from two research labs, one length of wait, and no spinner in the test. Source: <a href="https://www.chrisharrison.net/projects/progressbars/ProgBarHarrison.pdf" rel="noopener noreferrer">Harrison et al., 2007</a>.</p>`;
    out.focus({ preventScroll: true });
  }

  function renderHonest(vp) {
    const token = ++run;
    const still = reduced();
    vp.innerHTML = `<div class="dk-p-14-16">
      ${still ? '' : '<style>@keyframes cbk-pulse{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}</style>'}
      <p class="dk-m-b6 dk-ink">Processing payment… <span class="dk-tabular" data-sec>0s</span></p>
      <div class="dk-h-12 dk-r-6 dk-bg-border dk-overflow-hidden"><div class="dk-h-full dk-w-40pct dk-r-6 dk-bg-accent" style="${still ? '':'animation:cbk-pulse 1.6s ease-in-out infinite;'};"></div></div>
      <p class="dk-m-b10 dk-fs-13 dk-lh-1-55 dk-muted dk-m-t12">No percentage, because nothing here knows one. The words and the seconds are both true, and they stay true however long it takes.</p>
    </div>`;
    const t0 = Date.now();
    const id = setInterval(() => {
      const s = vp.querySelector('[data-sec]');
      if (token !== run || !s) return clearInterval(id);
      s.textContent = `${Math.round((Date.now() - t0) / 1000)}s`;
    }, 1000);
  }

  wireToggleDemo(root, { renderBroken: renderGuess, renderFixed: renderHonest, defaultState: 'broken' });
}
