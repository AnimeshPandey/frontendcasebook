import { wireToggleDemo, PRM } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// Ported from book chapter 87 (v3.1.2): words and markup marks arrive as their own tokens.
export const tokenize = (text) => text.match(/\s*(?:```|\*\*|`|\]\(|[[\]()]|[^\s*`[\]()]+|\*)/g) ?? [];

export const QUESTION = "How do I move my shop's database to the new server without losing any orders?";
export const ANSWER = [
  'Here is a safe order for moving the database to the new server.',
  '',
  '1. Put the app in read-only mode, so nothing is written during the move.',
  '2. Take a full backup of the old database, and check that it has finished.',
  '3. Restore the backup on the new server.',
  "4. Point the app's database setting at the new server.",
  '5. Turn read-only mode off, so people can save again.',
  '6. Save a test record, and check that it reaches the new server.',
  '7. Keep the old server for a day, then delete it.',
].join('\n');
export const TOKENS = tokenize(ANSWER);
export const STEPS = ANSWER.split('\n').filter((line) => /^\d+\. /.test(line));
export const LIMITS = [30, 60, 120];
export const KEY = 'dash.stopReason';

export function modelReply(from, limit) {
  return { tokens: TOKENS.slice(from, from + limit), stopReason: from + limit >= TOKENS.length ? 'end_turn' : 'max_tokens' };
}

// One AG-UI run per model request. A Continue run reopens msg-1, so its text appends.
export function agentRun(n, from, limit) {
  const { tokens, stopReason } = modelReply(from, limit);
  const ids = { threadId: 'thr-1', runId: `run-${n}` };
  return [
    { type: 'RUN_STARTED', ...ids },
    { type: 'TEXT_MESSAGE_START', messageId: 'msg-1', role: 'assistant' },
    ...tokens.map((delta) => ({ type: 'TEXT_MESSAGE_CONTENT', messageId: 'msg-1', delta })),
    { type: 'TEXT_MESSAGE_END', messageId: 'msg-1', metadata: { [KEY]: stopReason } },
    { type: 'RUN_FINISHED', ...ids },
  ];
}

export const newPanel = () => ({ text: '', metadata: {}, state: 'idle', parts: 0, tokens: 0 });

function read(p, e) {
  if (e.type === 'RUN_STARTED') p.state = 'writing';
  if (e.type === 'TEXT_MESSAGE_CONTENT') { p.text += e.delta; p.tokens += 1; }
  if (e.type.startsWith('TEXT_MESSAGE') && e.metadata) Object.assign(p.metadata, e.metadata);
  return p;
}

export function brokenPanel(p, e) {
  read(p, e);
  if (e.type === 'RUN_FINISHED') { p.parts += 1; p.state = 'complete'; }
  return p;
}

export function ending(stopReason) {
  if (stopReason === 'end_turn') return 'complete';
  if (stopReason === 'max_tokens' || stopReason === 'model_context_window_exceeded') return 'cut-off';
  return 'unknown';
}

export function fixedPanel(p, e) {
  read(p, e);
  if (e.type === 'RUN_FINISHED') { p.parts += 1; p.state = ending(p.metadata[KEY]); }
  return p;
}

export const wholeSteps = (text) => STEPS.filter((line) => text.includes(line)).length;

export function askUntilDone(limit) {
  const p = newPanel();
  const runs = [];
  do {
    const run = agentRun(runs.length + 1, p.tokens, limit);
    run.forEach((e) => fixedPanel(p, e));
    runs.push(run);
  } while (p.state === 'cut-off' && runs.length < 10);
  return { panel: p, runs };
}

const steps = (p) => `${wholeSteps(p.text)} of ${STEPS.length} steps`;

export function verdict(p, fixed, limit) {
  const whole = wholeSteps(p.text) === STEPS.length;
  if (!fixed && !whole) return { tone: 'bad', text: `The panel says Answer complete, but only ${steps(p)} arrived whole. The model stopped at its ${limit}-token limit (max_tokens), and the panel never read why.` };
  if (p.state === 'cut-off') return { tone: 'warn', text: `The panel says Cut off, with ${steps(p)} so far. Press Continue for the rest.` };
  const parts = fixed ? ` after ${p.parts} ${p.parts === 1 ? 'part' : 'parts'}` : '';
  return { tone: 'ok', text: `Complete${parts}: all ${STEPS.length} steps arrived, and the model ended with end_turn.${fixed ? '' : ' This time the panel is right.'}` };
}

const line = (e) => {
  if (e.type === 'TEXT_MESSAGE_CONTENT') return `TEXT_MESSAGE_CONTENT  delta ${JSON.stringify(e.delta)}`;
  if (e.type === 'TEXT_MESSAGE_END') return `TEXT_MESSAGE_END  metadata ${JSON.stringify(e.metadata)}`;
  if (e.type === 'RUN_FINISHED') return `RUN_FINISHED  ${e.runId}, no outcome, so success`;
  return e.type;
};

function setup(vp, mode, ui) {
  const fixed = mode === 'fixed';
  const gen = ++ui.gen;
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Maren asks her hosting dashboard's assistant how to move her shop's database. The agent server streams the model's reply to the page as AG-UI events. ${fixed
      ? `This panel reads the model's stop reason, <code>${KEY}</code> in the message's metadata, before it calls the answer complete.`
      : 'This panel calls the answer complete when RUN_FINISHED arrives.'}</p>
    <label class="dk-block dk-m-t8 dk-fs-13 dk-fw-700" for="taltf-limit">max_tokens on each model request</label>
    <select id="taltf-limit" data-limit class="dk-block dk-w-full dk-border-box dk-mt-4 dk-p-6-8 dk-r-6 dk-border dk-bg dk-ink dk-font-inherit">
      ${LIMITS.map((n) => `<option value="${n}"${n === ui.limit ? ' selected' : ''}>${n} tokens</option>`).join('')}
    </select>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Ask the assistant', 'data-run', true)}</div>
    <div class="dk-m-t10 dk-p-10 dk-r-8 dk-border dk-bg-surface-2">
      <p class="dk-m-0 dk-fs-12 dk-muted dk-break">Maren: ${QUESTION}</p>
      <div data-answer class="dk-m-t8 dk-fs-13 dk-lh-15 dk-pre-wrap dk-break dk-ink"></div>
      <div data-foot class="dk-flex dk-wrap dk-items-center dk-gap-8 dk-mt-8 dk-fs-13 dk-lh-15"></div>
    </div>
    <p data-status role="status" class="dk-m-t10 dk-fs-13 dk-lh-15">Press "Ask the assistant".</p>
    <div data-log hidden>
      <p data-log-title class="dk-m-t8 dk-fs-12 dk-fw-700"></p>
      <pre data-events class="dk-m-t4 dk-p-8 dk-r-6 dk-border dk-bg dk-mono dk-fs-12 dk-pre-wrap dk-break"></pre>
      <p data-note class="dk-m-t6 dk-fs-12 dk-lh-15 dk-muted"></p>
    </div>`;
  const $ = (s) => vp.querySelector(s);
  const ask = $('[data-run]');
  const reduce = fixed ? fixedPanel : brokenPanel;
  let p = newPanel();

  const paint = (run) => {
    $('[data-answer]').textContent = p.text;
    const foot = $('[data-foot]');
    if (p.state === 'writing') foot.innerHTML = '<span class="dk-muted">Writing…</span>';
    else if (p.state === 'complete') foot.innerHTML = '<span class="dk-ok dk-fw-700" data-no-mark>✓ Answer complete</span>';
    else if (p.state === 'cut-off') foot.innerHTML = `<span class="dk-warn dk-fw-700" data-no-mark>⚠ Cut off at the ${ui.limit}-token limit. This answer is incomplete.</span>${btn('Continue', 'data-continue')}`;
    else if (p.state === 'unknown') foot.innerHTML = '<span class="dk-warn dk-fw-700" data-no-mark>⚠ This answer may be incomplete.</span>';
    const more = foot.querySelector('[data-continue]');
    if (more) more.addEventListener('click', () => play(agentRun(p.parts + 1, p.tokens, ui.limit)));
    if (!run || p.state === 'writing') return;
    const v = verdict(p, fixed, ui.limit);
    $('[data-status]').innerHTML = status(v.text, v.tone);
    $('[data-log]').hidden = false;
    $('[data-log-title]').textContent = `The last three of the ${run.length} events in ${run[0].runId}`;
    $('[data-events]').textContent = run.slice(-3).map(line).join('\n');
    $('[data-note]').textContent = fixed
      ? `This panel merges the message's metadata and reads ${KEY} when the run finishes.`
      : 'This panel marks the answer complete at RUN_FINISHED and never reads the metadata.';
  };

  function play(run) {
    let i = 0;
    ask.disabled = true;
    $('[data-status]').textContent = 'Streaming the reply…';
    const tick = () => {
      if (gen !== ui.gen) return;
      const end = PRM ? run.length : Math.min(run.length, i + 3);
      for (; i < end; i++) reduce(p, run[i]);
      const done = i >= run.length;
      paint(done && run);
      if (!done) setTimeout(tick, 35);
      else ask.disabled = false;
    };
    tick();
  }

  const start = () => {
    ui.ran = true;
    p = newPanel();
    play(agentRun(1, 0, ui.limit));
  };
  ask.addEventListener('click', start);
  $('[data-limit]').addEventListener('change', (e) => {
    ui.limit = Number(e.target.value);
    if (ui.ran) start();
  });
  if (ui.ran) start();
}

export function initDemo(root) {
  const ui = { limit: 60, ran: false, gen: 0 };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
