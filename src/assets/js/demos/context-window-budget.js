import { wireToggleDemo } from './_demo-utils.js';

// A made-up run in a small window, so the limit is easy to reach.
export const WINDOW = 32000;
const SCALE = 36000;
const KINDS = {
  ask: ['setup and question', '#4C6E93'],
  files: ['files', '#A34851'],
  log: ['test log', '#8F6119'],
  reply: ["the model's replies", '#8A5A9C'],
};
const num = (n) => n.toLocaleString('en-US');
const ASK = { who: 'You', secs: 1, kind: 'ask', add: 3500, say: () => 'Instructions, the tool list and the question: why does ProductList crash?' };
const LOG = { who: 'Tools', secs: 4, kind: 'log', add: 8000 };

export const RUNS = {
  paste: [
    ASK,
    { who: 'You', secs: 1, kind: 'files', add: 24000, say: () => 'Paste 40 files, in case one of them helps.' },
    { who: 'Model', secs: 6, kind: 'reply', add: 200, say: (sent) => `Call 1 sends ${num(sent)} tokens. The model asks for the test log.` },
    { ...LOG, say: () => 'Run the tests. The log is 8,000 tokens.' },
    { who: 'Model', secs: 1, kind: 'reply', add: 0, say: (sent) => `Call 2 would send ${num(sent)} tokens. The window holds ${num(WINDOW)}, so it is refused.` },
  ],
  fetch: [
    ASK,
    { who: 'Model', secs: 2, kind: 'reply', add: 200, say: (sent) => `Call 1 sends ${num(sent)} tokens. The model asks for ProductList.tsx.` },
    { who: 'Tools', secs: 1, kind: 'files', add: 900, say: () => 'Read ProductList.tsx: 900 tokens.' },
    { who: 'Model', secs: 2, kind: 'reply', add: 200, say: (sent) => `Call 2 sends ${num(sent)}: the whole conversation again. It asks for useProducts.ts.` },
    { who: 'Tools', secs: 1, kind: 'files', add: 600, say: () => 'Read useProducts.ts: 600 tokens.' },
    { who: 'Model', secs: 2, kind: 'reply', add: 200, say: (sent) => `Call 3 sends ${num(sent)}. It asks for the test log.` },
    { ...LOG, say: () => 'Run the tests. The same 8,000 token log, and this time it fits.' },
    { who: 'Model', secs: 4, kind: 'reply', add: 400, say: (sent) => `Call 4 sends ${num(sent)} and answers: products is undefined until the request finishes. Start with an empty list.` },
  ],
};

/** Everything on screen after step i of a run. */
export function frame(run, i) {
  const parts = { ask: 0, files: 0, log: 0, reply: 0 };
  let used = 0;
  let sent = 0;
  let calls = 0;
  let say = '';
  let refused = false;
  RUNS[run].slice(0, i + 1).forEach((step) => {
    say = step.say(used);
    if (step.who === 'Model') {
      refused = used > WINDOW;
      if (!refused) { calls++; sent += used; }
    }
    parts[step.kind] += step.add;
    used += step.add;
  });
  return { parts, used, sent, calls, say, refused, who: RUNS[run][i].who, last: i === RUNS[run].length - 1 };
}

const SMALL = 'margin:0;font-size:13px;line-height:1.55;color:var(--casebook-ink-muted);';
const END = {
  paste: () => `<strong>No answer.</strong> The log that shows the cause did not fit, because 24,000 tokens of files went in first. Some tools cut or summarise older text at this point instead of refusing.`,
  fetch: (f) => `<strong>Answered, with ${num(WINDOW - f.used)} tokens of room left.</strong> Look at the total, though. The ${f.calls} calls sent ${num(f.sent)} tokens between them, about as many as the one big paste, because each call sends everything before it again. Fetching did not save tokens here. It kept room for the log, and it took more trips.`,
};

export function initDemo(root) {
  let timer = 0;

  function render(vp, run) {
    clearInterval(timer);
    const steps = RUNS[run];
    const lanes = ['You', 'Model', 'Tools'];
    vp.innerHTML = `<div class="dk-p-14-16">
      <div class="dk-flex dk-items-center dk-gap-12">
        <button class="dk-btn dk-min-w-84" type="button" data-play>Play</button>
        <input class="dk-flex-1 dk-min-w-0 dk-h-44 dk-m-0 dk-accent" type="range" min="0" max="${steps.length - 1}" value="0" aria-label="Step in the run">
        <span class="dk-fs-13 dk-tabular dk-muted" data-step aria-hidden="true"></span>
      </div>
      <div class="dk-grid dk-gap-3-2 dk-m-8-0-12 dk-fs-12 dk-lh-18 dk-muted" aria-hidden="true" style="grid-template-columns:44px ${steps.map((s) => `${s.secs}fr`).join(' ')};">
        ${lanes.map((l, r) => `<span class="dk-grid-column-1" style="grid-row:${r + 1};">${l}</span>`).join('')}
        ${steps.map((s, i) => `<span class="dk-r-3 dk-bg-accent" data-bar="${i}" style="grid-row:${lanes.indexOf(s.who) + 1};grid-column:${i + 2};"></span>`).join('')}
      </div>
      <p class="dk-m-b14 dk-min-h-4-5em dk-fs-14 dk-lh-15 dk-ink" data-say></p>
      <p class="dk-flex dk-between dk-gap-8 dk-m-b4 dk-fs-13 dk-ink"><span>Window</span><span class="dk-text-right dk-tabular" data-used></span></p>
      <div class="dk-relative dk-flex dk-gap-1 dk-h-22 dk-bg-border dk-r-4 dk-overflow-hidden" aria-hidden="true">
        ${Object.keys(KINDS).map((k) => `<span data-seg="${k}" style="background:${KINDS[k][1]};"></span>`).join('')}
        <span class="dk-absolute dk-top-0 dk-bottom-0 dk-w-3 dk-bg-ink" style="left:${WINDOW / SCALE * 100}%;"></span>
      </div>
      <ul class="dk-list-none dk-m-t8 dk-p-0 dk-min-h-88 dk-fs-13 dk-lh-22 dk-ink" data-parts></ul>
      <p data-sent style="${SMALL}margin-top:8px;font-variant-numeric:tabular-nums;"></p>
      <p class="dk-m-t12 dk-fs-14 dk-lh-15 dk-ink" data-end></p>
      <p style="${SMALL}margin-top:12px;">A made-up run with a small window, so the limit is easy to see. The upright line in the bar is the limit.</p>
    </div>`;
    const $ = (sel) => vp.querySelector(sel);
    const slider = $('input');
    const play = $('[data-play]');

    function draw() {
      const i = +slider.value;
      const f = frame(run, i);
      $('[data-step]').textContent = `${i + 1} / ${steps.length}`;
      $('[data-say]').innerHTML = `<strong>${f.who}.</strong> ${f.say}`;
      vp.querySelectorAll('[data-bar]').forEach((b) => { b.style.opacity = +b.dataset.bar === i ? 1 : +b.dataset.bar < i ? 0.45 : 0.12; });
      $('[data-used]').textContent = `${num(f.used)} of ${num(WINDOW)}${f.used > WINDOW ? `, ${num(f.used - WINDOW)} over` : ''}`;
      vp.querySelectorAll('[data-seg]').forEach((s) => { s.style.width = `${f.parts[s.dataset.seg] / SCALE * 100}%`; });
      $('[data-parts]').innerHTML = Object.entries(f.parts).filter(([, n]) => n).map(([k, n]) => `<li class="dk-flex dk-items-center dk-gap-8"><span class="dk-w-11 dk-h-11 dk-r-2" aria-hidden="true" style="background:${KINDS[k][1]};"></span><span class="dk-flex-1">${KINDS[k][0]}</span><span class="dk-tabular">${num(n)}</span></li>`).join('');
      $('[data-sent]').textContent = f.calls ? `Sent to the model so far: ${num(f.sent)} tokens in ${f.calls} call${f.calls === 1 ? '' : 's'}.` : 'Nothing sent to the model yet.';
      $('[data-end]').innerHTML = f.last ? END[run](f) : '';
      slider.setAttribute('aria-valuetext', `Step ${i + 1} of ${steps.length}. ${f.who}. ${f.say}`);
    }
    function stop() {
      clearInterval(timer);
      timer = 0;
      play.textContent = +slider.value === steps.length - 1 ? 'Replay' : 'Play';
      $('[data-say]').removeAttribute('aria-live');
    }
    play.addEventListener('click', () => {
      if (timer) return stop();
      if (+slider.value === steps.length - 1) slider.value = 0;
      $('[data-say]').setAttribute('aria-live', 'polite');
      play.textContent = 'Pause';
      draw();
      timer = setInterval(() => {
        if (!slider.isConnected) return clearInterval(timer);
        slider.value = +slider.value + 1;
        draw();
        if (+slider.value === steps.length - 1) stop();
      }, 2400);
    });
    slider.addEventListener('input', () => { stop(); draw(); });
    draw();
  }

  wireToggleDemo(root, { renderBroken: (vp) => render(vp, 'paste'), renderFixed: (vp) => render(vp, 'fetch'), defaultState: 'broken' });
}
