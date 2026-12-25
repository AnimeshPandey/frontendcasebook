import { wireToggleDemo } from './_demo-utils.js';

const SAMPLE = [
  { name: 'Website redesign', owner: 'Priya', status: 'active' },
  { name: 'Q3 report', owner: 'me', status: 'active' },
  { name: 'Mobile app', owner: 'Sam', status: 'active' },
  { name: 'Brand refresh', owner: 'Priya', status: 'archived' },
  { name: 'Onboarding emails', owner: 'me', status: 'active' },
  { name: 'Pricing page', owner: 'Sam', status: 'archived' },
];
const SCENARIOS = {
  fresh: { label: 'New account', projects: [], query: '', status: 'any', owner: 'anyone' },
  search: { label: 'Search with no matches', projects: SAMPLE, query: 'zebra', status: 'any', owner: 'anyone' },
  filters: { label: 'Filters that exclude everything', projects: SAMPLE, query: '', status: 'archived', owner: 'me' },
};
const APP_BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;border:1px solid var(--casebook-border);background:var(--casebook-surface);color:var(--casebook-ink);';

let teardown = null;

function setup(vp, mode, scenarioKey = 'fresh') {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';
  const s = { ...SCENARIOS[scenarioKey], projects: [...SCENARIOS[scenarioKey].projects] };
  let steps = 0;
  let recovered = false;

  vp.innerHTML = `
    <div class="dk-flex dk-wrap dk-gap-6" role="group" aria-label="Scenario">
      ${Object.entries(SCENARIOS).map(([k, v]) => `<button class="dk-btn" type="button" data-scenario="${k}" aria-pressed="${k === scenarioKey}">${v.label}</button>`).join('')}
    </div>
    <div class="dk-mt-10 dk-border dk-r-10 dk-bg-surface dk-ink dk-font-system-13 dk-overflow-hidden">
      <div class="dk-flex dk-wrap dk-gap-8 dk-items-center dk-p-8-12 dk-bg-surface-2 dk-border-b">
        <strong class="dk-mr-auto">Projects</strong>
        <input class="dk-font-inherit dk-fs-12-5 dk-p-4-6 dk-border dk-r-4 dk-bg-surface dk-ink dk-w-130" type="search" data-q aria-label="Search projects" placeholder="Search">
        <select class="dk-font-inherit dk-fs-12-5 dk-p-4-6 dk-border dk-r-4 dk-bg-surface dk-ink" data-status aria-label="Status"><option value="any">Any status</option><option value="active">Active</option><option value="archived">Archived</option></select>
        <select class="dk-font-inherit dk-fs-12-5 dk-p-4-6 dk-border dk-r-4 dk-bg-surface dk-ink" data-owner aria-label="Owner"><option value="anyone">Anyone</option><option value="me">Mine</option></select>
      </div>
      <div class="dk-min-h-190 dk-p-12" data-body></div>
    </div>
    ${fixed ? '<div data-live role="status" class="visually-hidden dk-absolute dk-w-1 dk-h-1 dk-overflow-hidden dk-clip-rect-0-0-0-0 dk-nowrap"></div>' : ''}
    <div class="dk-grid dk-cols-200 dk-gap-8 dk-mt-10 dk-fs-12-5">
      <div class="dk-p-8-10 dk-border dk-r-8"><div class="dk-muted">Screen reader hears</div><div class="dk-ink dk-mt-2" data-heard></div></div>
      <div class="dk-p-8-10 dk-border dk-r-8"><div class="dk-muted">Steps back to a useful list</div><div class="dk-ink dk-mt-2" data-steps>Not there yet</div></div>
    </div>`;

  const q = vp.querySelector('[data-q]');
  const statusSel = vp.querySelector('[data-status]');
  const ownerSel = vp.querySelector('[data-owner]');
  const body = vp.querySelector('[data-body]');
  const live = vp.querySelector('[data-live]');
  const heard = vp.querySelector('[data-heard]');
  const stepsOut = vp.querySelector('[data-steps]');
  q.value = s.query;
  statusSel.value = s.status;
  ownerSel.value = s.owner;

  const visible = () => s.projects.filter((p) =>
    p.name.toLowerCase().includes(s.query.trim().toLowerCase())
    && (s.status === 'any' || p.status === s.status)
    && (s.owner === 'anyone' || p.owner === 'me'));

  const announce = (text) => {
    if (live) live.textContent = text;
    heard.textContent = fixed ? `"${text}"` : 'Nothing. The list changed silently.';
  };

  const step = () => { if (!recovered) steps++; };

  const render = (initial = false) => {
    const list = visible();
    if (list.length) {
      body.innerHTML = `<ul class="dk-m-0 dk-p-0 dk-list-none dk-outline-offset-2" tabindex="-1" aria-label="Projects">${list.map((p) => `<li class="dk-flex dk-between dk-gap-8 dk-p-7-0 dk-border-b"><span>${p.name}</span><span class="dk-muted">${p.owner === 'me' ? 'You' : p.owner} · ${p.status}</span></li>`).join('')}</ul>`;
      if (!initial && !recovered) {
        recovered = true;
        stepsOut.innerHTML = `<span class="dk-ok dk-fw-600">Done in ${steps} step${steps === 1 ? '' : 's'}</span>`;
      }
      if (!initial) announce(`${list.length} project${list.length === 1 ? '' : 's'}`);
      return;
    }
    if (!fixed) {
      body.innerHTML = s.projects.length
        ? '<div class="dk-grid dk-place-center dk-min-h-160 dk-muted">No data</div>'
        : `<div class="dk-text-center dk-p-12-0">
            <p class="dk-m-b10 dk-muted">Nothing here yet</p>
            <div class="dk-flex dk-wrap dk-gap-6 dk-justify-center">
              ${['Import', 'Create', 'Invite team', 'Watch tour', 'Read docs'].map((l) => `<button type="button" data-act="${l}" data-own-look style="${APP_BTN}">${l}</button>`).join('')}
            </div>
          </div>`;
    } else if (!s.projects.length) {
      body.innerHTML = `<div class="dk-max-w-320 dk-m-0-auto dk-text-center dk-p-8-0">
        <p class="dk-m-b4 dk-fs-15 dk-fw-700">No projects yet</p>
        <p class="dk-m-b12 dk-muted">Projects keep a team's tasks, files and deadlines in one place.</p>
        <button class="dk-btn dk-btn--primary" type="button" data-act="Create">Create a project</button>
        <p class="dk-m-t10 dk-fs-12 dk-muted">You can import from a spreadsheet later.</p>
      </div>`;
    } else if (s.query.trim()) {
      body.innerHTML = `<div class="dk-max-w-320 dk-m-0-auto dk-text-center dk-p-8-0">
        <p class="dk-m-b4 dk-fs-15 dk-fw-700">No projects match "${s.query.trim().replace(/</g, '&lt;')}"</p>
        <p class="dk-m-b12 dk-muted">Search looks at project names. You have ${s.projects.length} projects.</p>
        <button class="dk-btn dk-btn--primary" type="button" data-act="clear-search">Clear search</button>
      </div>`;
    } else {
      const active = [s.status !== 'any' && `Status: ${s.status}`, s.owner === 'me' && 'Owner: you'].filter(Boolean);
      body.innerHTML = `<div class="dk-max-w-320 dk-m-0-auto dk-text-center dk-p-8-0">
        <p class="dk-m-b4 dk-fs-15 dk-fw-700">No projects match these filters</p>
        <p class="dk-m-b12 dk-muted">${active.join(' and ')}</p>
        <button class="dk-btn dk-btn--primary" type="button" data-act="clear-filters">Clear filters</button>
      </div>`;
    }
    if (initial) heard.textContent = 'Nothing yet. Try to get back to a list.';
    else announce(body.querySelector('p')?.textContent ?? '');
  };

  vp.querySelectorAll('[data-scenario]').forEach((b) => b.addEventListener('click', () => setup(vp, mode, b.dataset.scenario), { signal: ac.signal }));
  let editing = false;
  q.addEventListener('input', () => { if (!editing) { editing = true; step(); } s.query = q.value; render(); }, { signal: ac.signal });
  q.addEventListener('blur', () => { editing = false; }, { signal: ac.signal });
  statusSel.addEventListener('change', () => { step(); s.status = statusSel.value; render(); }, { signal: ac.signal });
  ownerSel.addEventListener('change', () => { step(); s.owner = ownerSel.value; render(); }, { signal: ac.signal });
  body.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    step();
    if (act === 'Create' || act === 'Import') s.projects.push({ name: 'Untitled project', owner: 'me', status: 'active' });
    if (act === 'clear-search') { s.query = ''; q.value = ''; }
    if (act === 'clear-filters') { s.status = 'any'; s.owner = 'anyone'; statusSel.value = 'any'; ownerSel.value = 'anyone'; }
    render();
    if (fixed) body.querySelector('ul')?.focus();
    if (['Invite team', 'Watch tour', 'Read docs'].includes(act)) {
      body.insertAdjacentHTML('beforeend', `<p class="dk-m-t10 dk-text-center dk-fs-12 dk-muted">"${act}" leads somewhere else, and the list is still empty.</p>`);
    }
  }, { signal: ac.signal });

  render(true);
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
