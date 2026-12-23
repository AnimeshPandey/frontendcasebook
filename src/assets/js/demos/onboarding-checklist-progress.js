import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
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
    <div class="dk-p-10 dk-border dk-r-8">
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;">
        <strong style="font-size:14px;">Get started</strong>
        <span class="dk-fs-13" data-count></span>
      </div>
      <div aria-hidden="true" style="height:8px;margin:6px 0 8px;border-radius:4px;background:var(--casebook-border);overflow:hidden;"><div data-bar style="height:100%;width:0;background:${OK};${PRM ? '' : 'transition:width .3s ease-out;'}"></div></div>
      <ul class="dk-list-none dk-m-0 dk-p-0" data-list></ul>
      ${fixed ? `<button class="dk-btn dk-mt-6" type="button" data-hide>Hide this checklist</button>` : ''}
    </div>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;
  const $ = (s) => vp.querySelector(s);

  const draw = () => {
    const done = tasks.filter((t) => t.done).length;
    const pct = Math.round((done / tasks.length) * 100);
    $('[data-count]').textContent = `${done} of ${tasks.length} done`;
    $('[data-bar]').style.width = `${pct}%`;
    $('[data-list]').innerHTML = tasks.map((t, i) => `
      <li style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px 0;border-top:1px solid var(--casebook-border);font-size:13px;">
        <span style="${t.done ? 'text-decoration:line-through;color:var(--casebook-ink-faint);' : ''}">${t.done ? '✓ ' : ''}${t.label}${fixed && !t.done ? ` <span class="dk-faint">· ${t.min} min</span>` : ''}</span>
        ${t.done ? '' : `<button class="dk-btn" type="button" data-task="${i}">Do it</button>`}
      </li>`).join('');
    vp.querySelectorAll('[data-task]').forEach((b) => b.addEventListener('click', () => { tasks[+b.dataset.task].done = true; draw(); }));
    const next = tasks.find((t) => !t.done);
    if (!next && fixed) vp.firstElementChild.hidden = true;
    $('[data-out]').innerHTML = next
      ? `Progress <strong style="color:${done ? OK : BAD};">${pct}%</strong>. The next task takes about <strong style="color:${next.min > 5 ? BAD : OK};">${next.min} ${next.min === 1 ? 'minute' : 'minutes'}</strong>: ${next.label}.${fixed && done === 2 ? ' The two ticked steps were really done at sign-up.' : ''}`
      : `<strong class="dk-ok">All done.</strong>${fixed ? ' The checklist hides itself now.' : ' The checklist stays on every page until someone deletes it.'}`;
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
