import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TASKS = [
  { id: 'tokens', name: 'Dark-mode colour tokens', files: ['tokens.css'], min: 4, ctx: 18 },
  { id: 'tests', name: 'Tests for Cart', files: ['Cart.tsx', 'Cart.test.tsx'], min: 6, ctx: 22 },
  { id: 'lint', name: 'Lint fixes in utils', files: ['utils.ts'], min: 3, ctx: 12 },
  { id: 'readme', name: 'README setup steps', files: ['README.md'], min: 2, ctx: 6 },
  { id: 'empty', name: 'Cart empty state', files: ['Cart.tsx'], min: 5, ctx: 20 },
];
const MS_PER_MIN = 220;

function schedule(owned) {
  const free = {};
  return TASKS.map((t) => {
    const start = owned ? Math.max(0, ...t.files.map((f) => free[f] ?? 0)) : 0;
    const end = start + t.min;
    if (owned) t.files.forEach((f) => { free[f] = end; });
    return { ...t, start, end };
  });
}

function lostUpdates(plan) {
  const version = {};
  const lost = [];
  const events = plan.flatMap((t) => [[t.start, 'read', t], [t.end, 'write', t]]).sort((a, b) => a[0] - b[0] || (a[1] === 'write' ? -1 : 1));
  const seen = {};
  const by = {};
  for (const [, kind, t] of events) {
    for (const f of t.files) {
      if (kind === 'read') seen[`${t.id}:${f}`] = version[f] ?? 0;
      else if ((version[f] ?? 0) !== seen[`${t.id}:${f}`]) lost.push({ victim: by[f], text: `${t.name} saved ${f} over the ${by[f].name} changes, which are now gone` });
      else { version[f] = (version[f] ?? 0) + 1; by[f] = t; }
    }
  }
  return lost;
}

function setup(vp, mode) {
  vp._run = Symbol();
  const fixed = mode === 'fixed';
  const plan = schedule(fixed);
  const total = Math.max(...plan.map((t) => t.end));
  const scale = 12;
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">Five frontend tasks go to subagents, each in its own context. ${fixed ? 'Tasks that share a file wait for each other.' : 'All five start at once.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Run the tasks</button>
    <div data-gantt style="margin-top:8px;display:grid;gap:4px;font-size:12px;">${plan.map((t) => `<div><div>${t.name} <span style="opacity:.75;">(${t.files.join(', ')})</span></div><div style="position:relative;height:10px;background:var(--casebook-border);border-radius:5px;"><span data-bar="${t.id}" style="position:absolute;inset-block:0;left:${(t.start / scale) * 100}%;width:0;max-width:${(t.min / scale) * 100}%;background:var(--casebook-accent);border-radius:5px;"></span></div></div>`).join('')}</div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);

  $('[data-run]').addEventListener('click', (e) => {
    e.currentTarget.disabled = true;
    const run = (vp._run = Symbol());
    const t0 = performance.now();
    const frame = () => {
      if (vp._run !== run) return;
      const now = PRM ? total : (performance.now() - t0) / MS_PER_MIN;
      for (const t of plan) $(`[data-bar="${t.id}"]`).style.width = `${(Math.min(t.min, Math.max(0, now - t.start)) / scale) * 100}%`;
      if (now < total) { requestAnimationFrame(frame); return; }
      const lost = lostUpdates(plan);
      const solo = TASKS.reduce((a, t) => a + t.min, 0);
      const soloCtx = TASKS.reduce((a, t) => a + t.ctx, 0);
      $('[data-out]').innerHTML = lost.length
        ? `<strong style="color:${BAD};">Done in ${total} minutes, but ${lost.length} task's work was lost:</strong> ${lost.map((l) => l.text).join('; ')}. Two subagents edited Cart.tsx at the same time.`
        : `<strong style="color:${OK};">Done in ${total} minutes with nothing lost.</strong> The two Cart.tsx tasks ran one after the other; everything else ran in parallel. One agent doing all five in order would take ${solo} minutes, its context growing to about ${soloCtx}k tokens by the last task.`;
      for (const t of plan) {
        if (lost.some((l) => l.victim === t || l.victim.id === t.id)) $(`[data-bar="${t.id}"]`).style.background = BAD;
      }
    };
    requestAnimationFrame(frame);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
