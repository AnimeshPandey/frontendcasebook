import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// Ported from book chapter 117 (v3.1.2) with its seed, so the counts match the book's demo.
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

// Every field draws from the generator, in the book's order, even the ones this demo doesn't use.
export function apps(rng, n) {
  return Array.from({ length: n }, () => ({
    malicious: rng.next() < 0.02,
    leaksBy: rng.next() < 0.9 ? 'fetch' : 'navigation',
    runaway: rng.next() < 0.04,
    frozenFor: 10 + rng.next() * 20,
    isolatingBrowser: rng.next() < 0.85,
    wantsWrite: rng.next() < 0.3,
    approves: rng.next() < 0.15,
  }));
}

export const WATCHDOG = 2;
export const RUN = [
  { id: 'main', how: "On the editor's main thread", ownThread: 'never', watchdog: false },
  { id: 'same-site', how: 'In a sandboxed iframe on the same site', ownThread: 'never', watchdog: false },
  { id: 'heartbeat', how: 'In a frame on a separate site, removed when its heartbeat stops', ownThread: 'isolating', watchdog: true },
  { id: 'worker', how: `In a worker inside that frame, terminated after ${WATCHDOG} s`, ownThread: 'always', watchdog: true },
];

export function outcome(a, r) {
  if (!a.runaway) return 'finished';
  const own = r.ownThread === 'always' || (r.ownThread === 'isolating' && a.isolatingBrowser);
  return own && r.watchdog ? 'stopped' : 'froze';
}

export function run(as, r) {
  let runaway = 0;
  let frozen = 0;
  let reloads = 0;
  let stopped = 0;
  for (const a of as) {
    const o = outcome(a, r);
    if (o === 'finished') continue;
    runaway++;
    if (o === 'stopped') stopped++;
    else {
      frozen += a.frozenFor;
      reloads++;
    }
  }
  return { runaway, frozen, reloads, stopped };
}

export const model = () => apps(mulberry32(117), 10_000);
export const isolated = (as) => as.filter((a) => a.runaway && a.isolatingBrowser).length;

const n = (x) => Math.round(x).toLocaleString('en-US');

export function verdict(r, id) {
  const tally = `${n(r.frozen)} s frozen in total, ${n(r.reloads)} reloads, ${r.stopped} of ${r.runaway} stopped within ${WATCHDOG} s`;
  if (id === 'main') return { tone: 'bad', text: `Each looping app ran on the editor's own thread, so no key press, click or timer in the editor could run until the user reloaded: ${tally}.` };
  if (id === 'same-site') return { tone: 'bad', text: `The sandbox kept the code away from the editor's cookies and page. In the book's model the frame still shares the editor's main thread: ${tally}.` };
  if (id === 'heartbeat') return { tone: 'warn', text: `For ${r.stopped} of ${r.runaway}, the frame ran in its own process, went quiet, and the editor removed it. For the other ${r.reloads}, the browser ran the frame on the editor's thread, so the editor's own timer waited behind the loop: ${tally}.` };
  return { tone: 'ok', text: `Each loop ran on the worker's own thread, and the frame terminated it after ${WATCHDOG} s: ${tally}.` };
}

const OPTIONS = { broken: ['main', 'same-site'], fixed: ['heartbeat', 'worker'] };

function setup(vp, mode, ui) {
  const fixed = mode === 'fixed';
  const as = ui.apps;
  const total = run(as, RUN[0]).runaway;
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Margit's app builder shows each generated app in a preview pane beside the editor. The book's model makes 10,000 apps, and ${total} of them loop forever. ${fixed
      ? `Here the preview runs on a separate site. In the model, ${isolated(as)} of the ${total} looping apps run in a browser that gives that frame its own process.`
      : 'Here the preview shares a thread with the editor, where Yorick is typing.'}</p>
    <label class="dk-block dk-m-t8 dk-fs-13 dk-fw-700" for="sasf-where">Where the preview runs</label>
    <select id="sasf-where" data-where class="dk-block dk-w-full dk-border-box dk-mt-4 dk-p-6-8 dk-r-6 dk-border dk-bg dk-ink dk-font-inherit">
      ${OPTIONS[mode].map((id) => `<option value="${id}"${id === ui[mode] ? ' selected' : ''}>${RUN.find((r) => r.id === id).how}</option>`).join('')}
    </select>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Run the 10,000 apps', 'data-run', true)}</div>
    <div class="dk-m-t10 dk-p-10 dk-r-8 dk-border dk-bg-surface-2">
      <p class="dk-m-0 dk-fs-12 dk-muted">The ${total} apps that loop forever, one square each</p>
      <div data-grid aria-hidden="true" class="dk-flex dk-wrap dk-mt-6 dk-lh-0"></div>
      <p class="dk-m-t6 dk-fs-11 dk-muted">Filled square: stopped within ${WATCHDOG} s. Hollow square: froze the editor until the user reloaded.</p>
      <dl class="dk-m-t8 dk-fs-13 dk-tabular">
        <div class="dk-flex dk-wrap dk-between dk-gap-8 dk-border-t dk-p-4-0"><dt>Seconds the editor was frozen</dt><dd class="dk-m-0" data-k="frozen">not run</dd></div>
        <div class="dk-flex dk-wrap dk-between dk-gap-8 dk-border-t dk-p-4-0"><dt>Page reloads by the user</dt><dd class="dk-m-0" data-k="reloads">not run</dd></div>
        <div class="dk-flex dk-wrap dk-between dk-gap-8 dk-border-t dk-p-4-0"><dt>Runaway apps stopped within ${WATCHDOG} s</dt><dd class="dk-m-0" data-k="stopped">not run</dd></div>
      </dl>
    </div>
    <p data-status role="status" class="dk-m-t10 dk-fs-13 dk-lh-15">Press "Run the 10,000 apps".</p>`;
  const $ = (s) => vp.querySelector(s);

  const go = () => {
    ui.ran = true;
    const r = RUN.find((x) => x.id === ui[mode]);
    const res = run(as, r);
    $('[data-grid]').innerHTML = as
      .filter((a) => a.runaway)
      .map((a) => `<span class="dk-inline-block dk-w-10 dk-h-10 dk-m-1 dk-r-2 dk-border-box ${outcome(a, r) === 'stopped' ? 'dk-bg-ok' : 'dk-border-bad'}"></span>`)
      .join('');
    $('[data-k="frozen"]').textContent = `${n(res.frozen)} s`;
    $('[data-k="reloads"]').textContent = n(res.reloads);
    $('[data-k="stopped"]').textContent = `${res.stopped} of ${res.runaway}`;
    const v = verdict(res, r.id);
    $('[data-status]').innerHTML = status(v.text, v.tone);
  };

  $('[data-run]').addEventListener('click', go);
  $('[data-where]').addEventListener('change', (e) => {
    ui[mode] = e.target.value;
    if (ui.ran) go();
  });
  if (ui.ran) go();
}

export function initDemo(root) {
  const ui = { apps: model(), broken: 'main', fixed: 'worker', ran: false };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
