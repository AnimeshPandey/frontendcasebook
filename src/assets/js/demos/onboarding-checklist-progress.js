import { wireToggleDemo, PRM } from './_demo-utils.js';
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
      <div class="dk-flex dk-between dk-gap-8 dk-items-baseline">
        <strong class="dk-fs-14">Get started</strong>
        <span class="dk-fs-13" data-count></span>
      </div>
      <div class="dk-h-8 dk-m-6-0-8 dk-r-4 dk-bg-border dk-overflow-hidden" aria-hidden="true"><div class="dk-h-full dk-w-0 dk-bg-ok" data-bar style="${PRM ? '':'transition:width .3s ease-out;'};"></div></div>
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
      <li class="dk-flex dk-gap-8 dk-items-center dk-between dk-p-6-0 dk-border-t dk-fs-13">
        <span style="${t.done ? 'text-decoration:line-through;color:var(--casebook-ink-faint);' : ''}">${t.done ? '✓ ' : ''}${t.label}${fixed && !t.done ? ` <span class="dk-faint">· ${t.min} min</span>` : ''}</span>
        ${t.done ? '' : `<button class="dk-btn" type="button" data-task="${i}">Do it</button>`}
      </li>`).join('');
    vp.querySelectorAll('[data-task]').forEach((b) => b.addEventListener('click', () => { tasks[+b.dataset.task].done = true; draw(); }));
    const next = tasks.find((t) => !t.done);
    if (!next && fixed) vp.firstElementChild.hidden = true;
    $('[data-out]').innerHTML = next
      ? `Progress <strong class="${done ? 'dk-ok' : 'dk-bad'}">${pct}%</strong>. The next task takes about <strong class="${next.min > 5 ? 'dk-bad' : 'dk-ok'}">${next.min} ${next.min === 1 ? 'minute' : 'minutes'}</strong>: ${next.label}.${fixed && done === 2 ? ' The two ticked steps were really done at sign-up.' : ''}`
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
