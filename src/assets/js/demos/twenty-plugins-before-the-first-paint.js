import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const PLUGINS = 20;
export const SEED = 71;
export const BOOT_MS = 300;
export const LONG_TASK_MS = 50;
export const ACTIVATION_MS = [10, 150];

// The book's seeded generator and activation model (chapter 71), unchanged.
export function mulberry32(seed = 42) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
  };
}

export function activationSession(rng, n) {
  return Array.from({ length: n }, () => {
    const cost = rng.int(...ACTIVATION_MS);
    const r = rng.next();
    return { cost, event: r < 0.2 ? 0 : r < 0.6 ? rng.int(1_000, 600_000) : null };
  });
}

export const ACTIVATION = [
  { how: 'all at startup ("*")', kind: 'eager' },
  { how: 'on its activation event, run during boot', kind: 'event' },
  { how: 'on its activation event, after first paint', kind: 'paintFirst' },
  { how: 'on its event, the rest after first paint (onStartupFinished)', kind: 'afterStartup' },
];

export function activationRun(plugins, a) {
  const activeAt = new Map();
  let t = BOOT_MS;
  let painted = false;
  let longTasks = 0;
  const activate = (id) => {
    if (activeAt.has(id)) return;
    t += plugins[id].cost;
    activeAt.set(id, t);
    if (painted && plugins[id].cost > LONG_TASK_MS) longTasks++;
  };
  const ids = plugins.map((_, id) => id);
  const at = (id) => plugins[id].event;
  const onFile = ids.filter((id) => plugins[id].event === 0);
  if (a.kind === 'eager') ids.forEach(activate);
  if (a.kind === 'event') onFile.forEach(activate);
  const firstPaint = t;
  painted = true;
  const events = ids.filter((id) => plugins[id].event !== null).sort((x, y) => at(x) - at(y));
  const queue = a.kind === 'afterStartup' ? [...ids] : [];
  for (let i = 0; i < events.length || queue.length > 0; ) {
    if (i < events.length && at(events[i]) <= t) activate(events[i++]);
    else if (queue.length > 0) activate(queue.shift());
    else t = at(events[i]);
  }
  const waits = events.filter((id) => at(id) > 0).map((id) => Math.max(0, activeAt.get(id) - at(id)));
  return {
    firstPaint,
    fileReady: Math.max(firstPaint, ...onFile.map((id) => activeAt.get(id))),
    activated: activeAt.size,
    activationMs: [...activeAt.keys()].reduce((s, id) => s + plugins[id].cost, 0),
    longTasks,
    slowestCommand: Math.max(0, ...waits),
  };
}

// Same schedule as activationRun, kept as a list so the demo can draw it.
export function activationLog(plugins, a) {
  const log = [];
  let t = BOOT_MS;
  let painted = false;
  const activate = (id, by) => {
    if (log.some((e) => e.id === id)) return;
    log.push({ id, start: t, end: t + plugins[id].cost, by, afterPaint: painted });
    t += plugins[id].cost;
  };
  const ids = plugins.map((_, id) => id);
  const at = (id) => plugins[id].event;
  const onFile = ids.filter((id) => at(id) === 0);
  if (a.kind === 'eager') ids.forEach((id) => activate(id, 'startup'));
  if (a.kind === 'event') onFile.forEach((id) => activate(id, 'file'));
  painted = true;
  const events = ids.filter((id) => at(id) !== null).sort((x, y) => at(x) - at(y));
  const queue = a.kind === 'afterStartup' ? [...ids] : [];
  for (let i = 0; i < events.length || queue.length > 0; ) {
    if (i < events.length && at(events[i]) <= t) {
      const id = events[i++];
      activate(id, at(id) === 0 ? 'file' : 'command');
    } else if (queue.length > 0) activate(queue.shift(), 'warm');
    else t = at(events[i]);
  }
  return log;
}

const FULL = activationSession(mulberry32(SEED), PLUGINS);
export const SCALE_MS = BOOT_MS + FULL.reduce((s, p) => s + p.cost, 0);

export function startup(n, kind) {
  const plugins = FULL.slice(0, n);
  const policy = ACTIVATION.find((a) => a.kind === kind);
  return { plugins, ...activationRun(plugins, policy), log: activationLog(plugins, policy) };
}

export function usage(plugins) {
  const file = plugins.filter((p) => p.event === 0).length;
  const commanded = plugins.filter((p) => p.event !== null && p.event > 0).length;
  return { file, commanded, unused: plugins.length - file - commanded };
}

// Bar pieces as percentages of SCALE_MS; command activations happen minutes later and are left out.
export function segments(r) {
  const pct = (ms) => Math.round((10000 * ms) / SCALE_MS) / 100;
  const tone = (e) => (!e.afterPaint ? 'dk-bg-critical' : e.end - e.start > LONG_TASK_MS ? 'dk-warn dk-bg-currentcolor' : 'dk-bg-ok');
  return [{ l: 0, w: pct(BOOT_MS), cls: 'dk-bg-border' }, ...r.log.filter((e) => e.by !== 'command').map((e) => ({ l: pct(e.start), w: pct(e.end - e.start), cls: tone(e) }))];
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const LABEL = {
  eager: 'All at startup, as the * event does',
  event: 'On its event, during boot',
  paintFirst: 'On its event, after the first paint',
  afterStartup: 'On its event, and the rest after startup (onStartupFinished)',
};

export function headline(r, n, kind) {
  const paint = `First paint at ${r.firstPaint} ms.`;
  if (kind === 'eager') return `${status(paint, 'bad')} ${n === 1 ? 'The one plugin' : `All ${n} plugins`} activated before the window drew anything: ${r.activationMs} ms of activation work after a ${BOOT_MS} ms boot.`;
  const wait = r.slowestCommand ? `the slowest command waited ${r.slowestCommand} ms for its plugin` : 'no command waited';
  if (kind === 'event') return `${status(paint, 'warn')} Only the open file's plugins activated during boot, and the window still waited for them. ${r.activated} of ${plural(n, 'plugin')} activated in the session, and ${wait}.`;
  if (kind === 'paintFirst') return `${status(paint, 'ok')} The open file's plugins were ready at ${r.fileReady} ms. ${r.activated} of ${plural(n, 'plugin')} activated in the session, and ${wait}.`;
  return `${status(`${paint} No command waited.`, 'warn')} ${r.activated} of ${plural(n, 'plugin')} activated, with ${plural(r.longTasks, 'long task')} after the first paint, while the user starts typing.`;
}

function details(r, n) {
  const rows = [
    ['First paint', `${r.firstPaint} ms`],
    ["Open file's plugins ready", `${r.fileReady} ms`],
    ['Plugins activated', `${r.activated} of ${n}`],
    ['Activation work', `${r.activationMs} ms`],
    ['Long tasks after the first paint', r.longTasks],
    ['Slowest command wait', `${r.slowestCommand} ms`],
  ];
  return `<ul class="dk-list-none dk-m-t8 dk-p-0 dk-tabular">${rows.map(([k, v]) => `<li class="dk-p-4-0 dk-border-t">${k}: <strong>${v}</strong></li>`).join('')}</ul>`;
}

function compare(n) {
  const rows = ACTIVATION.map((a) => {
    const r = startup(n, a.kind);
    return `<li class="dk-p-4-0 dk-border-t"><strong>${LABEL[a.kind]}:</strong> first paint ${r.firstPaint} ms, ${r.activated} of ${n} activated, ${r.activationMs} ms of work, ${plural(r.longTasks, 'long task')} after paint, slowest command ${r.slowestCommand} ms</li>`;
  }).join('');
  return `<ul class="dk-list-none dk-m-t8 dk-p-0 dk-break">${rows}</ul>
    <p class="dk-m-t8 dk-fs-12 dk-muted">The book's model: a ${BOOT_MS} ms boot, each activation one main-thread task of ${ACTIVATION_MS[0]} to ${ACTIVATION_MS[1]} ms, and commands spread over ten minutes.</p>`;
}

const swatch = (cls, text) => `<li class="dk-flex dk-items-center dk-gap-4"><span class="dk-inline-block dk-flex-none dk-w-12 dk-h-12 dk-r-2 ${cls}"></span>${text}</li>`;

function setup(vp, fixed, state) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Eskil opens a document in the editor. ${fixed
      ? 'Each plugin lists activation events in its manifest, such as opening this kind of file or running one of its commands, and the host activates it on the first of them.'
      : 'The host activates every installed plugin while the editor starts, as the * activation event does, and the window paints after the last one.'}</p>
    <p class="dk-m-t6 dk-fs-13 dk-lh-15 dk-muted" data-usage></p>
    <label class="dk-block dk-mt-10 dk-fs-13 dk-fw-600">Plugins installed: <span data-n></span>
      <input class="dk-block dk-w-full dk-mt-4 dk-accent" type="range" min="1" max="${PLUGINS}" step="1" data-installed>
    </label>
    ${fixed ? `<fieldset class="dk-m-t10 dk-p-8-10 dk-border dk-r-8 dk-fs-13" data-kinds>
      <legend class="dk-fw-600">When a plugin activates</legend>
      ${['event', 'paintFirst', 'afterStartup'].map((k) => `<label class="dk-flex dk-items-center dk-gap-6 dk-mt-4 dk-break"><input class="dk-flex-none dk-accent" type="radio" name="plugin-activation" value="${k}"${k === state.kind ? ' checked' : ''}><span class="dk-flex-1 dk-min-w-0">${LABEL[k]}</span></label>`).join('')}
    </fieldset>` : ''}
    <div class="dk-mt-10 dk-flex dk-wrap dk-gap-8">${btn('Start the editor', 'data-run', true)}${btn('Compare all four', 'data-compare')}</div>
    <div class="dk-mt-10" data-chart hidden aria-hidden="true">
      <div class="dk-relative dk-h-20 dk-r-4 dk-bg-surface-2 dk-border dk-overflow-hidden" data-track></div>
      <div class="dk-flex dk-between dk-fs-12 dk-muted dk-tabular"><span>0 ms</span><span>${SCALE_MS} ms</span></div>
      <ul class="dk-list-none dk-m-t6 dk-p-0 dk-fs-12 dk-flex dk-wrap dk-gap-6-14">
        ${swatch('dk-bg-border', `Editor boot, ${BOOT_MS} ms`)}${swatch('dk-bg-critical', 'Activation before the first paint')}${swatch('dk-warn dk-bg-currentcolor', 'Long task after the first paint')}${swatch('dk-bg-ok', 'Short activation after the first paint')}
      </ul>
    </div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const q = (s) => vp.querySelector(s);
  const [range, nOut, usageOut, chart, track, out, detail] = ['[data-installed]', '[data-n]', '[data-usage]', '[data-chart]', '[data-track]', '[data-out]', '[data-detail]'].map(q);
  const kind = () => (fixed ? state.kind : 'eager');
  range.value = String(state.n);
  const describe = () => {
    const u = usage(FULL.slice(0, state.n));
    nOut.textContent = String(state.n);
    usageOut.textContent = `Of the ${plural(state.n, 'plugin')} installed, ${u.file} ${u.file === 1 ? 'serves' : 'serve'} the file opened at launch, ${u.commanded} ${u.commanded === 1 ? 'handles' : 'handle'} a command run later in the session, and ${u.unused} ${u.unused === 1 ? 'is' : 'are'} never used.`;
  };
  const run = () => {
    state.ran = true;
    const r = startup(state.n, kind());
    track.innerHTML = segments(r).map((s) => `<span class="dk-absolute dk-top-0 dk-h-20 dk-border-box dk-border-r ${s.cls}" data-l="${s.l}" data-w="${s.w}"></span>`).join('');
    for (const el of track.querySelectorAll('[data-l]')) {
      el.style.left = `${el.dataset.l}%`;
      el.style.width = `${el.dataset.w}%`;
    }
    chart.hidden = false;
    out.innerHTML = headline(r, state.n, kind());
    detail.innerHTML = details(r, state.n);
  };
  describe();
  range.addEventListener('input', () => {
    state.n = Number(range.value);
    describe();
    if (state.ran) run();
  });
  q('[data-kinds]')?.addEventListener('change', (e) => {
    state.kind = e.target.value;
    if (state.ran) run();
  });
  q('[data-run]').addEventListener('click', run);
  q('[data-compare]').addEventListener('click', () => {
    chart.hidden = true;
    out.textContent = `Compared the four activation choices with ${plural(state.n, 'plugin')} installed.`;
    detail.innerHTML = compare(state.n);
  });
  if (state.ran) run();
}

export function initDemo(root) {
  const state = { n: PLUGINS, kind: 'paintFirst', ran: false };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false, state),
    renderFixed: (vp) => setup(vp, true, state),
  });
}
