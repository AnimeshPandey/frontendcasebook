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
const OK = 'var(--casebook-ok)';
const APP_BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;border:1px solid var(--casebook-border);background:var(--casebook-surface);color:var(--casebook-ink);';
const PRIMARY = 'padding:8px 14px;border-radius:6px;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;border:0;background:var(--casebook-accent);color:var(--casebook-accent-contrast);';
const INPUT = 'font:inherit;font-size:12.5px;padding:4px 6px;border:1px solid var(--casebook-border);border-radius:4px;background:var(--casebook-surface);color:var(--casebook-ink);';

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
    <div style="display:flex;flex-wrap:wrap;gap:6px;" role="group" aria-label="Scenario">
      ${Object.entries(SCENARIOS).map(([k, v]) => `<button class="dk-btn" type="button" data-scenario="${k}" aria-pressed="${k === scenarioKey}">${v.label}</button>`).join('')}
    </div>
    <div style="margin-top:10px;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-surface);color:var(--casebook-ink);font:13px/1.45 system-ui,sans-serif;overflow:hidden;">
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 12px;background:var(--casebook-surface-2);border-bottom:1px solid var(--casebook-border);">
        <strong style="margin-right:auto;">Projects</strong>
        <input type="search" data-q aria-label="Search projects" placeholder="Search" style="${INPUT}width:130px;">
        <select data-status aria-label="Status" style="${INPUT}"><option value="any">Any status</option><option value="active">Active</option><option value="archived">Archived</option></select>
        <select data-owner aria-label="Owner" style="${INPUT}"><option value="anyone">Anyone</option><option value="me">Mine</option></select>
      </div>
      <div data-body style="min-height:190px;padding:12px;"></div>
    </div>
    ${fixed ? '<div data-live role="status" class="visually-hidden" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;"></div>' : ''}
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-top:10px;font-size:12.5px;">
      <div style="padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Screen reader hears</div><div data-heard style="color:var(--casebook-ink);margin-top:2px;"></div></div>
      <div style="padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Steps back to a useful list</div><div data-steps style="color:var(--casebook-ink);margin-top:2px;">Not there yet</div></div>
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
      body.innerHTML = `<ul tabindex="-1" aria-label="Projects" style="margin:0;padding:0;list-style:none;outline-offset:2px;">${list.map((p) => `<li style="display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid var(--casebook-border);"><span>${p.name}</span><span style="color:var(--casebook-ink-muted);">${p.owner === 'me' ? 'You' : p.owner} · ${p.status}</span></li>`).join('')}</ul>`;
      if (!initial && !recovered) {
        recovered = true;
        stepsOut.innerHTML = `<span style="color:${OK};font-weight:600;">Done in ${steps} step${steps === 1 ? '' : 's'}</span>`;
      }
      if (!initial) announce(`${list.length} project${list.length === 1 ? '' : 's'}`);
      return;
    }
    if (!fixed) {
      body.innerHTML = s.projects.length
        ? '<div style="display:grid;place-items:center;min-height:160px;color:var(--casebook-ink-muted);">No data</div>'
        : `<div style="text-align:center;padding:12px 0;">
            <p style="margin:0 0 10px;color:var(--casebook-ink-muted);">Nothing here yet</p>
            <div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;">
              ${['Import', 'Create', 'Invite team', 'Watch tour', 'Read docs'].map((l) => `<button type="button" data-act="${l}" data-own-look style="${APP_BTN}">${l}</button>`).join('')}
            </div>
          </div>`;
    } else if (!s.projects.length) {
      body.innerHTML = `<div style="max-width:320px;margin:0 auto;text-align:center;padding:8px 0;">
        <p style="margin:0 0 4px;font-size:15px;font-weight:700;">No projects yet</p>
        <p style="margin:0 0 12px;color:var(--casebook-ink-muted);">Projects keep a team's tasks, files and deadlines in one place.</p>
        <button type="button" data-act="Create" style="${PRIMARY}">Create a project</button>
        <p style="margin:10px 0 0;font-size:12px;color:var(--casebook-ink-muted);">You can import from a spreadsheet later.</p>
      </div>`;
    } else if (s.query.trim()) {
      body.innerHTML = `<div style="max-width:320px;margin:0 auto;text-align:center;padding:8px 0;">
        <p style="margin:0 0 4px;font-size:15px;font-weight:700;">No projects match "${s.query.trim().replace(/</g, '&lt;')}"</p>
        <p style="margin:0 0 12px;color:var(--casebook-ink-muted);">Search looks at project names. You have ${s.projects.length} projects.</p>
        <button type="button" data-act="clear-search" style="${PRIMARY}">Clear search</button>
      </div>`;
    } else {
      const active = [s.status !== 'any' && `Status: ${s.status}`, s.owner === 'me' && 'Owner: you'].filter(Boolean);
      body.innerHTML = `<div style="max-width:320px;margin:0 auto;text-align:center;padding:8px 0;">
        <p style="margin:0 0 4px;font-size:15px;font-weight:700;">No projects match these filters</p>
        <p style="margin:0 0 12px;color:var(--casebook-ink-muted);">${active.join(' and ')}</p>
        <button type="button" data-act="clear-filters" style="${PRIMARY}">Clear filters</button>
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
      body.insertAdjacentHTML('beforeend', `<p style="margin:10px 0 0;text-align:center;font-size:12px;color:var(--casebook-ink-muted);">"${act}" leads somewhere else, and the list is still empty.</p>`);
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
