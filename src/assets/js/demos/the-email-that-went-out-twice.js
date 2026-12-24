import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const THREAD = 't-7';
export const ASK = 'i1';
export const KEY = `${THREAD}:${ASK}`;

// Stage s: what had happened when the tab reloaded.
export const MOMENTS = [
  'while the agent is still writing the reply',
  'while the approval card waits for Greta',
  'just after Greta presses Approve, before her answer reaches the server',
  'after the server has her answer, before the email goes',
  'after the email goes, before the page hears about it',
  'after the page shows "Sent", while the agent adds a note to the ticket',
  'after the run has finished',
];

export function makeServer(fixed) {
  return { fixed, runs: 1, sent: [], keys: new Map(), open: new Set() };
}

// One AG-UI resume entry: { interruptId, status: 'resolved', payload: { approved: true } }.
export function resume(server) {
  const runId = `r${++server.runs}`;
  if (server.fixed && server.keys.has(KEY)) return { runId, sent: false, first: server.keys.get(KEY) };
  server.open.delete(ASK);
  server.sent.push(runId);
  if (server.fixed) server.keys.set(KEY, runId);
  return { runId, sent: true };
}

export function play(s, fixed) {
  const server = makeServer(fixed);
  const log = [['Page', 'Greta asks the agent to reply to Hamid. Run r1 starts.']];
  let copy = 'nothing from this run';
  let approvals = 0;
  if (s >= 1) {
    server.open.add(ASK);
    log.push(['Server', 'r1 ends with a question: "Send this reply to Hamid?"']);
    if (!fixed) copy = 'the question';
    log.push(['Page', fixed ? 'The page shows Approve.' : 'The page shows Approve, and saves its copy of the run.']);
  }
  if (s >= 2) { approvals++; log.push(['Page', 'Greta presses Approve.']); }
  let first = null;
  if (s >= 3) { first = resume(server); log.push(['Server', `The answer arrives, and run ${first.runId} starts.`]); }
  if (s >= 4) log.push(['Server', `${first.runId} sends the email to Hamid.`]);
  if (s >= 5) log.push(['Page', 'The page shows "Sent".']);
  if (s >= 6) {
    log.push(['Server', `${first.runId} finishes.`]);
    if (!fixed) { copy = 'the finished run'; log.push(['Page', 'The page saves its copy again.']); }
  }
  log.push(['Reload', `The tab reloads ${MOMENTS[s]}.`]);
  if (s === 0) { server.open.add(ASK); log.push(['Server', 'r1 ends with the question while the page is reloading.']); }
  if (s === 2) log.push(['Server', 'Her answer was lost with the page, so the question is still open.']);
  if (s === 3) log.push(['Server', `${first.runId} sends the email to Hamid.`]);
  if (s >= 3 && s <= 5) log.push(['Server', `${first.runId} finishes.`]);
  const answered = s >= 3;
  const shown = fixed ? server.open.has(ASK) : copy === 'the question';
  if (fixed) log.push(['Page', shown ? `The page asks the server what is open on ${THREAD}: one question. It shows Approve.` : `The page asks the server what is open on ${THREAD}: nothing. It shows "Sent by ${first.runId}".`]);
  else log.push(['Page', `The page restores its saved copy, which holds ${copy}.${shown ? ' It shows Approve again.' : ''}`]);
  if (shown) {
    approvals++;
    const r = resume(server);
    log.push(['Page', 'Greta presses Approve.']);
    log.push(['Server', `Run ${r.runId} starts and sends the email to Hamid.`]);
  }
  return { s, fixed, server, log, approvals, staleCard: shown && answered, emails: server.sent.length };
}

export function everyMoment(fixed) {
  const all = MOMENTS.map((_, s) => play(s, fixed));
  return {
    total: all.length,
    twice: all.filter((r) => r.emails > 1).length,
    none: all.filter((r) => r.emails === 0).length,
    once: all.filter((r) => r.emails === 1).length,
    staleCards: all.filter((r) => r.staleCard).length,
  };
}

// The same resume once more: a second tab, a double press, or a page that resends.
export function sendAgain(result) {
  const r = resume(result.server);
  result.emails = result.server.sent.length;
  result.log.push(['Page', 'The same answer is sent again.']);
  result.log.push(['Server', r.sent
    ? `Run ${r.runId} has no key to check, so it sends the email again.`
    : `Run ${r.runId} finds key ${KEY} done by ${r.first}, and returns the saved result. A key made from the run id, ${r.runId}:send, would have been new.`]);
  return r;
}

const plural = (n) => `${n} email${n === 1 ? '' : 's'}`;

function verdict(r) {
  if (r.emails === 0) return status('Hamid got no email.', 'bad') + ' The question waits on the server, and the page never shows it.';
  if (r.emails > 1) return status(`Hamid got ${plural(r.emails)}.`, 'bad') + (r.staleCard ? ' Greta was asked again after the server already had her answer.' : '');
  return status('Hamid got 1 email.', 'ok') + (r.approvals > 1 ? ' Greta answered twice, because her first answer never arrived.' : '');
}

function summary(fixed) {
  const t = everyMoment(fixed);
  return fixed
    ? `Reloading at each of the ${t.total} moments: Hamid got exactly 1 email in ${t.once} of ${t.total}, and Greta saw an answered question again in ${t.staleCards}.`
    : `Reloading at each of the ${t.total} moments: Hamid got a second email in ${t.twice}, no email in ${t.none}, and exactly 1 in ${t.once}. Greta saw an answered question again in ${t.staleCards}.`;
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Greta asks the support agent to answer Hamid. The agent writes the reply and asks before it sends. The tab reloads once during the run. ${fixed
      ? `After the reload, the page asks the server what is open on the thread. The send carries the key ${KEY}, from the thread and the question.`
      : 'After the reload, the page restores the copy of the run it saved the last time a run finished. The send has no key.'}</p>
    <label class="dk-block dk-mt-8 dk-fs-13">Reload the tab
      <select class="dk-block dk-font-inherit dk-w-full dk-max-w-full dk-border-box dk-mt-4 dk-p-4-6 dk-border dk-r-6 dk-bg dk-ink" data-moment>${MOMENTS.map((m, i) => `<option value="${i}"${i === 4 ? ' selected' : ''}>${m}</option>`).join('')}</select>
    </label>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn('Play the run', 'data-run', true)}${btn('Send the same answer again', 'data-again')}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <ol class="dk-list-none dk-m-t4 dk-p-0 dk-fs-13 dk-lh-15" data-log></ol>
    <p class="dk-m-t8 dk-fs-12 dk-muted" data-all></p>`;
  const out = vp.querySelector('[data-out]');
  const list = vp.querySelector('[data-log]');
  const all = vp.querySelector('[data-all]');
  const moment = vp.querySelector('[data-moment]');
  let r = null;
  const draw = () => {
    list.innerHTML = r.log.map(([who, text]) => `<li class="dk-p-4-0 dk-border-t dk-break"><span class="dk-fw-600${who === 'Reload' ? ' dk-warn' : ''}">${who}:</span> ${text}</li>`).join('');
    out.innerHTML = verdict(r);
  };
  vp.querySelector('[data-run]').addEventListener('click', () => {
    r = play(Number(moment.value), fixed);
    draw();
    all.textContent = summary(fixed);
  });
  vp.querySelector('[data-again]').addEventListener('click', () => {
    if (!r) { out.textContent = 'Play the run first.'; return; }
    sendAgain(r);
    draw();
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
