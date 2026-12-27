import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const ORDERS = [
  ['marlow', 'M-1041', 420],
  ['marlow', 'M-1042', 310],
  ['marlow', 'M-1043', 95],
  ['harbor', 'H-2210', 9800],
  ['harbor', 'H-2211', 7450],
].map(([tenant, number, total]) => ({ tenant, number, total }));

export const TOOLS = {
  list: { label: 'List my orders', sql: 'SELECT … WHERE tenant_id = $1' },
  find: { label: 'Find order M-1042', sql: "SELECT … WHERE tenant_id = $1 AND number = 'M-1042'" },
  biggest: { label: 'My two biggest orders', sql: 'SELECT … ORDER BY total DESC LIMIT 2' },
};

// The person asking always belongs to Marlow. The last request on the same connection was for Harbor.
export function runTool({ tool, policy, asOwner = false, forgot = false, wholeSession = false }) {
  let rows = ORDERS;
  if (policy && !asOwner) {
    const setting = !forgot ? 'marlow' : wholeSession ? 'harbor' : null;
    rows = rows.filter((o) => o.tenant === setting);
  }
  // two of the three queries have their own filter; "biggest" was written later and has none
  if (tool !== 'biggest') rows = rows.filter((o) => o.tenant === 'marlow');
  if (tool === 'find') rows = rows.filter((o) => o.number === 'M-1042');
  if (tool === 'biggest') rows = [...rows].sort((a, b) => b.total - a.total).slice(0, 2);
  return { rows, leaked: rows.some((o) => o.tenant !== 'marlow') };
}

const check = (name, text) =>
  `<label class="dk-flex dk-items-center dk-gap-8 dk-mt-8 dk-fs-13 dk-pointer"><input type="checkbox" class="dk-accent dk-flex-none" data-flag="${name}"> <span class="dk-flex-1 dk-min-w-0">${text}</span></label>`;

export function initDemo(root) {
  const state = { tool: 'biggest', asOwner: false, forgot: false, wholeSession: false };
  let policy = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <p class="dk-m-0 dk-fs-13 dk-lh-15">An order assistant calls one of three tools. The person asking works at <strong>Marlow Cafe Supply</strong> and may see only Marlow's orders.</p>
        <div role="group" aria-label="Tool the model calls" class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${Object.entries(TOOLS)
          .map(([key, tool]) => btn(tool.label, `data-tool="${key}"`))
          .join('')}</div>
        <div data-switches>${check('asOwner', 'The app connects to the database as the owner of the table')}${check('forgot', 'This request never says which customer it is for')}${check('wholeSession', 'The customer is set for the whole connection, and Harbor used it last')}</div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-tool]');
        if (!button) return;
        state.tool = button.dataset.tool;
        draw(vp);
      });
      vp.addEventListener('change', (event) => {
        const flag = event.target.dataset?.flag;
        if (!flag) return;
        state[flag] = event.target.checked;
        draw(vp);
      });
    }
    for (const button of vp.querySelectorAll('button[data-tool]')) {
      const on = button.dataset.tool === state.tool;
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('dk-btn--primary', on);
    }
    vp.querySelector('[data-switches]').hidden = !policy;
    const { rows, leaked } = runTool({ ...state, policy });
    const headline = leaked
      ? status("Another company's orders reached the model.", 'bad')
      : rows.length
        ? status("Only Marlow's orders reached the model.", 'ok')
        : status('No rows reached the model.', 'warn');
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0 dk-break-word"><code>${TOOLS[state.tool].sql}</code></p>
      <p class="dk-m-t6" role="status">${headline}</p>
      <ul class="dk-list-none dk-m-0 dk-p-0 dk-tabular">${rows
        .map((o) => `<li class="dk-p-6-0 dk-border-t"><span class="dk-fw-600">${o.number}</span>, ${o.total.toLocaleString('en')}: <span class="${o.tenant === 'marlow' ? 'dk-ok' : 'dk-bad'}">${o.tenant === 'marlow' ? 'Marlow' : 'Harbor Foods'}</span></li>`)
        .join('')}</ul>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { policy = false; draw(vp); },
    renderFixed: (vp) => { policy = true; draw(vp); },
  });
}
