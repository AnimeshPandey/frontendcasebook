import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:36px;padding:4px 10px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TASKS = {
  broken: [
    ['Connect your data warehouse', 20],
    ['Set up single sign-on', 15],
    ['Invite your team', 3],
    ['Create a dashboard', 5],
    ['Customise the theme', 4],
    ['Install the mobile app', 2],
    ['Upload your logo', 1],
    ['Verify your email', 1],
  ],
  fixed: [
    ['Create your account', 0, true],
    ['Verify your email', 0, true],
    ['Upload your logo', 1],
    ['Invite your team', 3],
    ['Create a dashboard from a template', 5],
    ['Install the mobile app', 2],
    ['Connect your data warehouse', 20],
  ],
};

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const tasks = TASKS[mode].map(([label, min, done]) => ({ label, min, done: !!done }));
  vp.innerHTML = `
    <div style="padding:10px;border:1px solid var(--casebook-border);border-radius:8px;">
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;">
        <strong style="font-size:14px;">Get started</strong>
        <span data-count style="font-size:13px;"></span>
      </div>
      <div aria-hidden="true" style="height:8px;margin:6px 0 8px;border-radius:4px;background:var(--casebook-border);overflow:hidden;"><div data-bar style="height:100%;width:0;background:${OK};${PRM ? '' : 'transition:width .3s ease-out;'}"></div></div>
      <ul data-list style="list-style:none;margin:0;padding:0;"></ul>
      ${fixed ? `<button type="button" data-hide style="${BTN}margin-top:6px;">Hide this checklist</button>` : ''}
    </div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);

  const draw = () => {
    const done = tasks.filter((t) => t.done).length;
    const pct = Math.round((done / tasks.length) * 100);
    $('[data-count]').textContent = `${done} of ${tasks.length} done`;
    $('[data-bar]').style.width = `${pct}%`;
    $('[data-list]').innerHTML = tasks.map((t, i) => `
      <li style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px 0;border-top:1px solid var(--casebook-border);font-size:13px;">
        <span style="${t.done ? 'text-decoration:line-through;color:var(--casebook-ink-faint);' : ''}">${t.done ? '✓ ' : ''}${t.label}${fixed && !t.done ? ` <span style="color:var(--casebook-ink-faint);">· ${t.min} min</span>` : ''}</span>
        ${t.done ? '' : `<button type="button" data-task="${i}" style="${BTN}">Do it</button>`}
      </li>`).join('');
    vp.querySelectorAll('[data-task]').forEach((b) => b.addEventListener('click', () => { tasks[+b.dataset.task].done = true; draw(); }));
    const next = tasks.find((t) => !t.done);
    $('[data-out]').innerHTML = next
      ? `Progress <strong style="color:${done ? OK : BAD};">${pct}%</strong>. The next task takes about <strong style="color:${next.min > 5 ? BAD : OK};">${next.min} ${next.min === 1 ? 'minute' : 'minutes'}</strong>: ${next.label}.${fixed && done === 2 ? ' The two ticked steps were really done at sign-up.' : ''}`
      : `<strong style="color:${OK};">All done.</strong>${fixed ? ' The checklist hides itself now.' : ' The checklist stays on every page until someone deletes it.'}`;
  };
  $('[data-hide]')?.addEventListener('click', () => { $('[data-out]').textContent = 'Hidden. It comes back from the Help menu, with your progress kept.'; vp.firstElementChild.hidden = true; });
  draw();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
