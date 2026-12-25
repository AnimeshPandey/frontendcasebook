import { wireToggleDemo, PRM } from './_demo-utils.js';

const AGENTS = [
  { name: 'Billing Agent', skills: ['invoice-lookup'], auth: 'API key' },
  { name: 'Refunds Agent', skills: ['refund-processing', 'ticket-lookup'], auth: 'OAuth2 Bearer' },
  { name: 'Scheduling Agent', skills: ['callback-scheduling'], auth: 'API key' },
];

const HELD_CREDENTIAL = 'OAuth2 Bearer';
const TASK_SKILL = 'refund-processing';

function agentListHtml(highlightName) {
  return AGENTS.map((a) => {
    const active = a.name === highlightName;
    return `<div class="dk-p-8-10 dk-r-6 dk-mb-6 ${active ? 'dk-bg-surface-2' : 'dk-bg-transparent'} dk-border">
      <div class="dk-fs-12 dk-fw-600 dk-ink">${a.name}</div>
      <div class="dk-fs-11 dk-faint">skills: ${a.skills.join(', ')} · auth: ${a.auth}</div>
    </div>`;
  }).join('');
}

function renderBroken(vp) {
  vp.innerHTML = `
    <div class="dk-p-14-16">
      <p class="dk-fs-11 dk-faint dk-m-b10">✗ Routes by matching the task's keywords to an agent's name. No card fetched, nothing verified.</p>
      <p class="dk-fs-13 dk-ink dk-m-b10">Task: "Process a refund for order #4471"</p>
      <button class="dk-btn dk-btn--primary" id="a2a-run-broken">▶ Route refund request</button>
      <div class="dk-mt-12 dk-fs-12 dk-muted dk-min-h-70" id="a2a-log-broken"></div>
    </div>`;

  const btn = vp.querySelector('#a2a-run-broken');
  const log = vp.querySelector('#a2a-log-broken');

  btn.addEventListener('click', () => {
    btn.disabled = true;
    log.innerHTML = `<p class="dk-m-b6">Matching keyword "refund" → "billing"… routing to <strong>Billing Agent</strong> (name match, no card checked).</p>`;

    const delay = PRM ? 0 : 700;
    setTimeout(() => {
      log.innerHTML += `<p class="dk-m-b6 dk-ink">Sending task to Billing Agent…</p>`;
      const delay2 = PRM ? 0 : 700;
      setTimeout(() => {
        log.innerHTML += `<p class="dk-m-0 dk-bad" data-no-mark>✗ Billing Agent rejected the task: its only skill is <code>invoice-lookup</code> (read-only). Nothing was refunded, and the UI still shows "Submitted".</p>`;
        btn.disabled = false;
      }, delay2);
    }, delay);
  });
}

function renderFixed(vp) {
  vp.innerHTML = `
    <div class="dk-p-14-16">
      <p class="dk-fs-11 dk-faint dk-m-b10">✓ Fetches every connected agent's Agent Card first, then matches skill and auth before routing.</p>
      <p class="dk-fs-13 dk-ink dk-m-b10">Task: "Process a refund for order #4471". Held credential: ${HELD_CREDENTIAL}</p>
      <button class="dk-btn dk-btn--primary" id="a2a-run-fixed">▶ Route refund request</button>
      <div class="dk-mt-12" id="a2a-cards-fixed"></div>
      <div class="dk-mt-8 dk-fs-12 dk-muted dk-min-h-40" id="a2a-log-fixed"></div>
    </div>`;

  const btn = vp.querySelector('#a2a-run-fixed');
  const cardsEl = vp.querySelector('#a2a-cards-fixed');
  const log = vp.querySelector('#a2a-log-fixed');

  btn.addEventListener('click', () => {
    btn.disabled = true;
    cardsEl.innerHTML = '';
    log.innerHTML = `<p class="dk-m-0">Fetching /.well-known/agent-card.json from 3 connected agents…</p>`;

    const delay = PRM ? 0 : 800;
    setTimeout(() => {
      cardsEl.innerHTML = agentListHtml(null);
      log.innerHTML = `<p class="dk-m-b6">Agent Cards received. Matching skill <code>${TASK_SKILL}</code>…</p>`;

      const delay2 = PRM ? 0 : 700;
      setTimeout(() => {
        const match = AGENTS.find((a) => a.skills.includes(TASK_SKILL));
        cardsEl.innerHTML = agentListHtml(match.name);
        const authOk = match.auth === HELD_CREDENTIAL;
        log.innerHTML += `<p class="dk-m-b6">Skill match: <strong>${match.name}</strong> declares <code>${TASK_SKILL}</code> ✓</p>`;

        const delay3 = PRM ? 0 : 600;
        setTimeout(() => {
          log.innerHTML += `<p class="dk-m-0 ${authOk ? 'dk-ok' : 'dk-bad'}" data-no-mark>${authOk ? '✓' : '✗'} Auth check: orchestrator holds ${HELD_CREDENTIAL} → ${match.name} requires ${match.auth}, ${authOk ? 'match, routing task.' : 'mismatch, blocked.'}</p>`;
          btn.disabled = false;
        }, delay3);
      }, delay2);
    }, delay);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken,
    renderFixed,
  });
}
