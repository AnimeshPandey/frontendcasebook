import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BUILD = '#3B6EA5';
const DEPLOY = '#8A5A9E';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const PUSHES = [['A', 0, 90], ['B', 15, 35], ['C', 25, 40]];
const DEPLOY_S = 10;

function simulate(mode) {
  const runs = PUSHES.map(([sha, at, build]) => ({ sha, at, build, start: null, end: null, cancelled: null }));
  if (mode === 'broken') {
    for (const r of runs) { r.start = r.at; r.end = r.at + r.build + DEPLOY_S; }
    return runs;
  }
  let busyUntil = 0;
  let pending = null;
  const events = runs.map((r) => ({ t: r.at, r })).sort((a, b) => a.t - b.t);
  for (const { t, r } of events) {
    if (t >= busyUntil && !pending) { r.start = t; r.end = t + r.build + DEPLOY_S; busyUntil = r.end; continue; }
    if (pending) pending.cancelled = t;
    pending = r;
  }
  if (pending) { pending.start = busyUntil; pending.end = busyUntil + pending.build + DEPLOY_S; }
  return runs;
}

function setup(vp, mode) {
  vp.innerHTML = `
    <pre style="margin:0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;overflow:auto;"><code>${mode === 'fixed' ? 'concurrency:\n  group: pages\n  cancel-in-progress: false\n' : '# no concurrency group\n'}jobs:
  build: …
  deploy: { needs: build, uses: actions/deploy-pages }</code></pre>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Push A, B and C</button>
    <svg data-chart viewBox="0 0 340 120" role="img" aria-label="Timeline of three workflow runs" style="display:block;width:100%;max-width:560px;margin-top:8px;"></svg>
    <div role="log" aria-label="Deploy log"><ol data-log style="margin:4px 0 0;padding-inline-start:20px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></ol></div>
    <div data-out role="status" style="margin-top:4px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;

  const $ = (s) => vp.querySelector(s);
  $('[data-run]').addEventListener('click', () => {
    const runs = simulate(mode);
    const max = Math.max(...runs.map((r) => r.end || r.cancelled || 0)) + 5;
    const x = (t) => 30 + (t / max) * 300;
    const bars = runs.map((r, i) => {
      const y = 12 + i * 32;
      const label = `<text x="2" y="${y + 13}" font-size="12" fill="currentColor">${r.sha}</text><circle cx="${x(r.at)}" cy="${y + 9}" r="3" fill="currentColor"/>`;
      if (r.cancelled !== null) return `${label}<line x1="${x(r.at)}" x2="${x(r.cancelled)}" y1="${y + 9}" y2="${y + 9}" stroke="currentColor" stroke-dasharray="3 3"/><text x="${x(r.cancelled) + 4}" y="${y + 13}" font-size="11" fill="currentColor">cancelled while pending</text>`;
      const wait = r.start > r.at ? `<line x1="${x(r.at)}" x2="${x(r.start)}" y1="${y + 9}" y2="${y + 9}" stroke="currentColor" stroke-dasharray="3 3"/>` : '';
      return `${label}${wait}<rect x="${x(r.start)}" y="${y}" width="${x(r.start + r.build) - x(r.start)}" height="18" rx="3" fill="${BUILD}"/><rect x="${x(r.start + r.build)}" y="${y}" width="${x(r.end) - x(r.start + r.build)}" height="18" rx="3" fill="${DEPLOY}"/>`;
    }).join('');
    $('[data-chart]').innerHTML = `${bars}<text x="30" y="114" font-size="11" fill="currentColor">Blue: build. Purple: deploy. Seconds after push A: 0 to ${Math.round(max)}</text>`;
    const done = runs.filter((r) => r.end !== null && r.cancelled === null).sort((a, b) => a.end - b.end);
    $('[data-log]').innerHTML = done.map((r) => `<li>${r.end} s: run ${r.sha} deploys, the site now shows commit ${r.sha}</li>`).join('');
    const last = done[done.length - 1].sha;
    $('[data-out]').innerHTML = last === 'C'
      ? `<strong style="color:${OK};">The site ends on C, the latest commit.</strong> B never deployed, because C replaced it while it waited.`
      : `<strong style="color:${BAD};">The site ends on ${last}, the oldest commit.</strong> B and C deployed, then A, which built slowest, overwrote them.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
