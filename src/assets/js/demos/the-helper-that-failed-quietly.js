import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// The script: what each page's helper finds when it checks both parts of its page.
export const PAGES = [
  { id: 'cart', name: 'Cart', parts: [
    { name: 'item list', problems: ['every Remove button is read as "X"'] },
    { name: 'coupon field', problems: ['the coupon field has no label'] },
  ] },
  { id: 'shipping', name: 'Shipping', parts: [
    { name: 'address form', problems: ['errors are shown only in red', 'the postcode error is not announced'] },
    { name: 'delivery options', problems: ['the delivery choices cannot be picked with the arrow keys'] },
  ] },
  { id: 'payment', name: 'Payment', parts: [
    { name: 'card form', problems: ['the card number field has no label', 'the Pay button cannot be reached with Tab', 'the expiry error is not announced'] },
    { name: 'saved cards', problems: ['saved cards are images with no text'] },
  ] },
  { id: 'confirmation', name: 'Confirmation', parts: [
    { name: 'order summary', problems: ['the order total is an image of text'] },
    { name: 'receipt options', problems: [] },
  ] },
];
export const ENDINGS = [
  { id: 'timeout', label: 'Times out: its promise rejects' },
  { id: 'gaveUp', label: 'Gives up: replies that it stopped' },
  { id: 'partial', label: 'Stops halfway: checks one part of two' },
];
export const DEADLINE = 'no reply within 2 minutes';
const GAVE_UP = 'the page kept redirecting to sign-in';

const all = (page) => page.parts.flatMap((p) => p.problems);
export const TOTAL = PAGES.reduce((n, p) => n + all(p).length, 0);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// One helper's ending, in the shape Promise.allSettled reports it.
export function helper(page, ending) {
  if (ending === 'timeout') return { status: 'rejected', reason: DEADLINE };
  if (ending === 'gaveUp') return { status: 'fulfilled', value: { found: [], note: `I stopped: ${GAVE_UP}.`, result: { status: 'failed', reason: GAVE_UP } } };
  if (ending === 'partial') {
    const [first, ...rest] = page.parts;
    return { status: 'fulfilled', value: { found: first.problems, result: { status: 'partial', problems: first.problems, checked: [first.name], unchecked: rest.map((p) => p.name), reason: 'it ran out of steps' } } };
  }
  return { status: 'fulfilled', value: { found: all(page), result: { status: 'done', problems: all(page) } } };
}

export function run(failing, ending, only) {
  const pages = only ? PAGES.filter((p) => only.includes(p.id)) : PAGES;
  return pages.map((page) => ({ page, settled: helper(page, page.id === failing ? ending : 'done') }));
}

// Broken: keep the answers that came back, and summarise those.
export function summariseBroken(runs) {
  const rows = runs.filter((r) => r.settled.status === 'fulfilled').map((r) => ({ page: r.page.name, found: r.settled.value.found.length }));
  const found = rows.reduce((n, r) => n + r.found, 0);
  return { headline: `Checked the checkout: ${plural(found, 'problem')} found.`, rows, found, complete: true };
}

// Fixed: every helper gets exactly one typed result, and a rejection is a failed one.
export function toResult({ page, settled }) {
  if (settled.status === 'rejected') return { page, status: 'failed', reason: String(settled.reason) };
  const r = settled.value.result;
  return r && ['done', 'partial', 'failed'].includes(r.status) ? { page, ...r } : { page, status: 'failed', reason: 'no result reported' };
}

export function summariseFixed(results) {
  const n = results.length;
  const done = results.filter((r) => r.status === 'done').length;
  const found = results.reduce((sum, r) => sum + (r.problems ? r.problems.length : 0), 0);
  const missing = results.filter((r) => r.status !== 'done').map((r) => r.page.id);
  const headline = missing.length
    ? `Incomplete: ${done} of ${n} pages fully checked, ${plural(found, 'problem')} found so far.`
    : `Complete: ${n} of ${n} pages checked, ${plural(found, 'problem')} found.`;
  return { headline, done, found, missing, complete: !missing.length };
}

export function retry(results, pageId) {
  const [fresh] = run(null, null, [pageId]).map(toResult);
  return results.map((r) => (r.page.id === pageId ? fresh : r));
}

// The AG-UI events each version sends for the run.
export function trace(runs, fixed) {
  const events = runs.map(({ page }) => ({ type: 'SUBAGENT_STARTED', subagentRunId: page.id, name: 'check-page' }));
  for (const r of runs) {
    if (!fixed) {
      if (r.settled.status === 'fulfilled') events.push({ type: 'SUBAGENT_FINISHED', subagentRunId: r.page.id });
      continue;
    }
    const res = toResult(r);
    events.push(res.status === 'failed'
      ? { type: 'SUBAGENT_ERROR', subagentRunId: r.page.id, message: res.reason }
      : { type: 'SUBAGENT_FINISHED', subagentRunId: r.page.id, result: { status: res.status } });
  }
  const end = { type: 'RUN_FINISHED', threadId: 't-1', runId: 'r-1' };
  if (fixed) {
    const s = summariseFixed(runs.map(toResult));
    end.result = { complete: s.complete, missing: s.missing };
  }
  return [...events, end];
}

export function countTrace(events) {
  const n = (type) => events.filter((e) => e.type === type).length;
  const started = n('SUBAGENT_STARTED');
  const closed = n('SUBAGENT_FINISHED') + n('SUBAGENT_ERROR');
  return { started, closed, errors: n('SUBAGENT_ERROR'), open: started - closed };
}

// Every failure the script can make: each page, each way of failing.
export function everyFailure(fixed) {
  const t = { runs: 0, claimComplete: 0, countRight: 0, named: 0 };
  for (const page of PAGES) for (const ending of ENDINGS) {
    const runs = run(page.id, ending.id);
    const s = fixed ? summariseFixed(runs.map(toResult)) : summariseBroken(runs);
    t.runs++;
    if (s.complete) t.claimComplete++;
    if (s.found === TOTAL) t.countRight++;
    if (fixed && s.missing.includes(page.id)) t.named++;
  }
  return t;
}

function traceLine(events, prefix = 'Trace') {
  const c = countTrace(events);
  const err = events.find((e) => e.type === 'SUBAGENT_ERROR');
  const end = events[events.length - 1];
  return `${prefix}: ${plural(c.started, 'helper')} started, ${c.closed} closed, ${plural(c.errors, 'error')}${c.open ? `, ${c.open} still open` : ''}${err ? `. SUBAGENT_ERROR for ${err.subagentRunId}: "${err.message}"` : ''}. RUN_FINISHED${end.result ? ` with result complete: ${end.result.complete}` : ', no result'}.`;
}

const LI = 'dk-p-4-0 dk-border-t dk-flex dk-wrap dk-items-center dk-between dk-gap-6';

function fixedRow(r) {
  const n = r.problems ? plural(r.problems.length, 'problem') : '';
  if (r.status === 'done') return `<li class="${LI}"><span class="dk-min-w-0 dk-break">${r.page.name}: ${status('done', 'ok')}, ${n}</span></li>`;
  const text = r.status === 'partial'
    ? `${status('partial', 'warn')}, ${n} in the ${r.checked.join(', ')}; ${r.unchecked.join(', ')} not checked because ${r.reason}`
    : `${status('failed', 'bad')}, ${r.reason}`;
  return `<li class="${LI}"><span class="dk-min-w-0 dk-break">${r.page.name}: ${text}</span>${btn(`Retry ${r.page.name}`, `data-retry="${r.page.id}"`)}</li>`;
}

function brokenVerdict(s, page, ending) {
  const why = {
    timeout: `The ${page.name} helper's promise was rejected (${DEADLINE}), and the filter dropped it before the summary step.`,
    gaveUp: `The ${page.name} helper gave up in a polite note. A note with no problems in it reads as a clean page.`,
    partial: `The ${page.name} helper checked the ${page.parts[0].name} and never reached the ${page.parts[1].name}.`,
  }[ending];
  const lead = s.found === TOTAL
    ? status(`Reads as the whole checkout, and the count, ${s.found} of ${TOTAL}, is right by luck.`, 'bad')
    : status(`Reads as the whole checkout, with ${s.found} of the script's ${TOTAL} problems.`, 'bad');
  return `${lead} ${why}`;
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Four helpers each check one checkout page for accessibility problems. The helpers are scripted, and one of them fails. ${fixed
      ? 'Each helper ends with a typed result, done, partial or failed, and one that never answers counts as failed. Code writes the headline from those results.'
      : 'The code waits for all four with Promise.allSettled, keeps the answers that came back, and writes the summary from those.'}</p>
    <label class="dk-block dk-mt-8 dk-fs-13">Helper that fails
      <select class="dk-block dk-font-inherit dk-w-full dk-max-w-full dk-border-box dk-mt-4 dk-p-4-6 dk-border dk-r-6 dk-bg dk-ink" data-page>${PAGES.map((p) => `<option value="${p.id}"${p.id === 'payment' ? ' selected' : ''}>${p.name}</option>`).join('')}</select>
    </label>
    <label class="dk-block dk-mt-8 dk-fs-13">How it fails
      <select class="dk-block dk-font-inherit dk-w-full dk-max-w-full dk-border-box dk-mt-4 dk-p-4-6 dk-border dk-r-6 dk-bg dk-ink" data-ending>${ENDINGS.map((e) => `<option value="${e.id}">${e.label}</option>`).join('')}</select>
    </label>
    <div class="dk-mt-8">${btn('Run the audit', 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-view></div>
    <p class="dk-m-t8 dk-fs-12 dk-muted" data-all></p>`;
  const out = vp.querySelector('[data-out]');
  const view = vp.querySelector('[data-view]');
  let results = null;
  let retried = [];

  const drawFixed = (events) => {
    const s = summariseFixed(results);
    view.innerHTML = `
      <div class="dk-mt-8 dk-p-8-10 dk-border dk-r-8">
        <p class="dk-m-0 dk-fw-700 dk-break">${s.headline}</p>
        <ul class="dk-list-none dk-m-t6 dk-p-0">${results.map(fixedRow).join('')}</ul>
      </div>
      <p class="dk-m-t8 dk-fs-12 dk-mono dk-break">${traceLine(events)}</p>
      ${retried.map((id) => `<p class="dk-m-t4 dk-fs-12 dk-mono dk-break">${traceLine(trace(run(null, null, [id]), true), `Retry run for ${id}`)}</p>`).join('')}`;
    out.innerHTML = s.complete
      ? `${status(`Complete: ${s.found} of ${TOTAL} problems found.`, 'ok')} Every page reported done.`
      : `${status('Says it is incomplete, and names what is missing.', 'ok')} ${s.found} of ${TOTAL} problems so far. Retry ${results.filter((r) => r.status !== 'done').map((r) => r.page.name).join(', ')} to finish.`;
    view.querySelectorAll('[data-retry]').forEach((b) => b.addEventListener('click', () => {
      results = retry(results, b.dataset.retry);
      retried.push(b.dataset.retry);
      drawFixed(events);
    }));
  };

  vp.querySelector('[data-run]').addEventListener('click', () => {
    const failing = vp.querySelector('[data-page]').value;
    const ending = vp.querySelector('[data-ending]').value;
    const runs = run(failing, ending);
    const events = trace(runs, fixed);
    const t = everyFailure(fixed);
    if (fixed) {
      results = runs.map(toResult);
      retried = [];
      drawFixed(events);
      vp.querySelector('[data-all]').textContent = `Every failure in the script, ${PAGES.length} pages by ${ENDINGS.length} ways (${t.runs} runs): the headline says Incomplete in ${t.runs - t.claimComplete} and names the page with missing work in ${t.named}.`;
      return;
    }
    const s = summariseBroken(runs);
    view.innerHTML = `
      <div class="dk-mt-8 dk-p-8-10 dk-border dk-r-8">
        <p class="dk-m-0 dk-fw-700 dk-break">${s.headline}</p>
        <ul class="dk-list-none dk-m-t6 dk-p-0">${s.rows.map((r) => `<li class="dk-p-4-0 dk-border-t dk-break">${r.page}: ${r.found ? plural(r.found, 'problem') : 'no problems found'}</li>`).join('')}</ul>
      </div>
      <p class="dk-m-t8 dk-fs-12 dk-mono dk-break">${traceLine(events)}</p>`;
    out.innerHTML = brokenVerdict(s, PAGES.find((p) => p.id === failing), ending);
    vp.querySelector('[data-all]').textContent = `Every failure in the script, ${PAGES.length} pages by ${ENDINGS.length} ways (${t.runs} runs): the summary reads as complete in ${t.claimComplete}, and its count is right in ${t.countRight}, by luck.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
