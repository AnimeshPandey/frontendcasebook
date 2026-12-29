import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

const TICKETS = [
  { id: 't-1', text: 'Reset my password', right: 'account' },
  { id: 't-2', text: 'Charged twice', right: 'billing' },
  { id: 't-3', text: 'Crashes on start', right: 'bug' },
  { id: 't-4', text: 'Close my plan', right: 'cancel' },
];

const RUNS = {
  ordered: { label: 'Results in order', order: [0, 1, 2, 3], expired: -1 },
  shuffled: { label: 'Results shuffled', order: [1, 0, 3, 2], expired: -1 },
  expired: { label: 'One request expired', order: [0, 1, 2, 3], expired: 1 },
};

export function play({ byId, run }) {
  const { order, expired } = RUNS[run];
  const results = order.map((i) => ({ id: TICKETS[i].id, label: i === expired ? null : TICKETS[i].right }));
  const rows = TICKETS.map((ticket, i) => {
    const result = byId ? results.find((line) => line.id === ticket.id) : results[i];
    const retry = byId && result.label === null;
    return { text: ticket.text, label: result.label, retry, wrong: !retry && result.label !== ticket.right };
  });
  return { rows, wrong: rows.filter((row) => row.wrong).length, retry: rows.filter((row) => row.retry).length };
}

export function initDemo(root) {
  let run = 'shuffled';
  let byId = true;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <fieldset class="dk-m-0"><legend>The batch comes back</legend>${Object.entries(RUNS).map(([value, { label }]) => `
          <label class="dk-flex dk-items-center dk-gap-8 dk-mt-6 dk-pointer"><input type="radio" class="dk-accent dk-flex-none dk-m-0" name="batch-run" data-flag="${value}" value="${value}"${value === run ? ' checked' : ''}> <span>${label}</span></label>`).join('')}
        </fieldset>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.name !== 'batch-run') return;
        run = event.target.value;
        draw(vp);
      });
    }
    const { rows, wrong, retry } = play({ byId, run });
    const summary = wrong ? `${wrong} of 4 tickets ${wrong === 1 ? 'is' : 'are'} wrong, and the job reported success.`
      : retry ? 'Three labelled, one set aside to send again.' : 'All four labels are right.';
    vp.querySelector('[data-out]').innerHTML = `
      <ul class="dk-m-0">${rows.map((row) => `<li>${row.text}: <strong>${row.retry ? 'send again' : row.label ?? 'no label'}</strong>${row.wrong ? ' (wrong)' : ''}</li>`).join('')}</ul>
      <p class="dk-m-0 dk-mt-10" role="status">${status(summary, wrong ? 'bad' : 'ok')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { byId = false; draw(vp); },
    renderFixed: (vp) => { byId = true; draw(vp); },
  });
}
