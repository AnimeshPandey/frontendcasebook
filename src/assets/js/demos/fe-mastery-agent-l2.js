// Every number shown is computed by simulate(); nothing is a measured result.
import { wireToggleDemo } from './_demo-utils.js';

const STEPS = ['read ticket', 'look up order', 'send reply'];
const TICKETS = Array.from({ length: 12 }, (_, k) => {
  const id = 101 + k;
  return { id, doneAtDeploy: (k * 7) % 4, sendTimedOut: k % 5 === 4 };
});

export function simulate(durable) {
  return TICKETS.map((t) => {
    const sentBeforeDeploy = t.doneAtDeploy === 3 ? 1 : 0;
    const rerun = durable ? 0 : t.doneAtDeploy;
    let sends = sentBeforeDeploy;
    if (durable ? t.doneAtDeploy < 3 : true) sends += 1;
    if (t.sendTimedOut) sends += 1;
    const delivered = durable ? Math.min(sends, 1) : sends;
    const stepNow = durable ? (t.doneAtDeploy === 3 ? 'done' : STEPS[t.doneAtDeploy]) : 'not recorded';
    return { ...t, rerun, delivered, stepNow };
  });
}

function view(vp, durable) {
  const rows = simulate(durable);
  const twice = rows.filter((r) => r.delivered > 1).length;
  const redone = rows.reduce((n, r) => n + r.rerun, 0);
  vp.innerHTML = `
    <p class="dk-fs-0-8125rem dk-m-b8">${durable
      ? 'Durable: each step is saved when it finishes, and the reply carries the key <code>reply-&lt;ticket&gt;</code>, so the mail service drops a repeat.'
      : 'Hand-rolled: run state lives in memory, so the redeploy restarts every run from step 1, and the timed-out send is retried with no key.'}</p>
    <p class="dk-fs-0-9375rem dk-fw-700 dk-m-b8" data-result>Customers who got the reply twice: ${twice} of ${rows.length}. Steps run again after the redeploy: ${redone}.</p>
    <div class="dk-overflow-x-auto" tabindex="0" role="region" aria-label="Runs after the redeploy">
      <table class="dk-collapse dk-fs-0-8125rem dk-min-w-100pct">
        <thead><tr><th class="dk-p-6-4 dk-border-b dk-text-left">Ticket</th><th class="dk-p-6-4 dk-border-b dk-text-left">Done at deploy</th><th class="dk-p-6-4 dk-border-b dk-text-left">Step on record</th><th class="dk-p-6-4 dk-border-b dk-text-left">Run again</th><th class="dk-p-6-4 dk-border-b dk-text-left">Replies</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td class="dk-p-6-4 dk-border-b dk-text-left">#${r.id}${r.sendTimedOut ? ', send timed out' : ''}</td><td class="dk-p-6-4 dk-border-b dk-text-left">${r.doneAtDeploy} of 3</td><td class="dk-p-6-4 dk-border-b dk-text-left">${r.stepNow}</td><td class="dk-p-6-4 dk-border-b dk-text-left">${r.rerun}</td><td class="dk-p-6-4 dk-border-b dk-text-left" style="${r.delivered > 1 ? 'color:var(--casebook-critical);font-weight:700;' : ''};"${r.delivered > 1 ? ' data-mark="bad"' : ''}>${r.delivered}</td></tr>`).join('')}</tbody>
      </table>
    </div>`;
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => view(vp, false),
    renderFixed: (vp) => view(vp, true),
  });
}
