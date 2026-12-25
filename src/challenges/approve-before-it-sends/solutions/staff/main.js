import { start, resume, send } from 'casebook/agent';
import { tools, pounds } from './tools.js';

const INPUT = { text: '18:40 cancelled' };
const WARN_AT = 30_000;

const talk = document.querySelector('#talk');
const asksBox = document.querySelector('#asks');
const receipts = document.querySelector('#receipts');
const nothing = document.querySelector('#nothing');
const doneTitle = document.querySelector('#done-title');
const news = document.querySelector('#news');
const runButton = document.querySelector('#run');

const calls = new Map();
let open = [];
let streaming = false;
let words = null;
let beat = 0;
let bar = null;

const say = (text) => { news.textContent = text; };
const count = (n, one, many) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
const clock = (ms) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const numbers = (text) => [...String(text).matchAll(/(?<![\d:,.])\d{1,3}(?:,\d{3})*(?![\d:])/g)].map((m) => Number(m[0].replace(/,/g, '')));

function make(tag, props = {}, ...kids) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
}

function parse(text) {
  try {
    const value = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function addresses(to) {
  if (!to.length) return 'No one';
  const more = to.length > 3 ? ` and ${(to.length - 3).toLocaleString('en-GB')} more` : '';
  return `${count(to.length, 'address', 'addresses')}: ${to.slice(0, 3).join(', ')}${more}`;
}

// Facts come from the tool and its arguments, never the message.
function describe(name, args) {
  const tool = Object.hasOwn(tools, name) ? tools[name] : null;
  const undo = tool?.undo ?? 0;
  if (tool && name === 'send_email') {
    const to = Array.isArray(args.to) ? args.to : [];
    const people = count(to.length, 'person', 'people');
    return {
      undo, editable: true, people: to.length, title: `Send an email to ${people}`, doing: `sending to ${people}`, did: `Sent an email to ${people}`,
      facts: [['To', addresses(to)], ['Subject', String(args.subject ?? '')]],
      sent: ` Subject: “${String(args.subject ?? '')}”.`,
    };
  }
  if (tool && name === 'refund') {
    const n = Number(args.count) || 0;
    const money = pounds(Number(args.total) || 0);
    const people = count(n, 'person', 'people');
    return { undo, people: n, title: `Refund ${money} to ${people}`, doing: `refunding ${money} to ${people}`, did: `Refunded ${money} to ${people}`, facts: [['To', people], ['Total', money]], sent: '' };
  }
  if (tool && name === 'add_note') {
    return { undo, title: 'Add a note to the sailing', doing: 'adding the note', did: 'Added a note to the sailing', facts: [['Note', String(args.text ?? '')]], sent: ` “${String(args.text ?? '')}”.` };
  }
  return {
    undo: 0, unknown: true, title: `Run ${name}, a tool this app does not know`, doing: `running ${name}`, did: `Ran ${name}`,
    facts: [['Tool', name], ['Arguments', JSON.stringify(args)]], sent: '',
  };
}

function about(ask) {
  if (ask.name && ask.draft) return describe(ask.name, ask.draft);
  const title = ask.message ? `The agent asks: ${ask.message}` : 'The agent asks for a decision';
  return { undo: 0, unknown: true, title, doing: 'this', did: title, facts: ask.name ? [['Tool', ask.name], ['Arguments', 'Could not be read']] : [], sent: '' };
}

function mismatch(ask, d) {
  if (d.people === undefined) return '';
  const said = numbers(ask.message);
  if (!said.length || said.includes(d.people)) return '';
  return `The agent’s message says ${said[0].toLocaleString('en-GB')}, but this goes to ${count(d.people, 'person', 'people')}.`;
}

function changes(ask) {
  const { original: was, draft: now } = ask;
  if (ask.name !== 'send_email' || !was || !Array.isArray(was.to)) return [];
  const out = [];
  const gone = was.to.length - now.to.length;
  if (gone) out.push(`${count(gone, 'address', 'addresses')} removed`);
  if (now.subject !== was.subject) out.push('new subject');
  if (now.body !== was.body) out.push('message edited');
  return out;
}

// The only place that builds what is sent.
function toAnswer(ask) {
  if (ask.choice === 'decline') {
    const reason = ask.why.trim();
    return { interruptId: ask.id, status: 'resolved', payload: reason ? { approved: false, reason } : { approved: false } };
  }
  const payload = { approved: true };
  if (changes(ask).length) payload.editedArgs = structuredClone(ask.draft);
  return { interruptId: ask.id, status: 'resolved', payload };
}

function makeAsk(interrupt) {
  const call = interrupt.toolCallId ? calls.get(interrupt.toolCallId) : null;
  const args = call?.args ?? null;
  const expires = Date.parse(interrupt.expiresAt ?? '');
  return {
    id: String(interrupt.id), message: String(interrupt.message ?? ''), toolCallId: interrupt.toolCallId ?? null,
    expiresAt: Number.isFinite(expires) ? expires : Infinity,
    canEdit: Boolean(interrupt.responseSchema?.properties?.editedArgs),
    name: call?.name ?? null, original: args, draft: args ? structuredClone(args) : null,
    state: 'open', choice: null, note: '', why: '', warned: false, editing: false, asking: false,
  };
}

const live = () => open.filter((a) => a.state === 'open');
const busy = () => open.some((a) => a.state === 'sending');
const together = () => open.length > 1;

function timeLeft(ask) {
  const ms = ask.expiresAt - Date.now();
  if (!Number.isFinite(ms)) return '';
  if (ms <= 0) return 'Time is up.';
  const s = Math.ceil(ms / 1000);
  if (ms <= WARN_AT) return `${count(s, 'second', 'seconds')} left to decide.`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} left to decide.`;
}

function buildEditor(ask, parts) {
  const subject = make('input', { id: `${ask.id}-subject` });
  const body = make('textarea', { id: `${ask.id}-body`, rows: 4 });
  const list = make('ul', { className: 'list' });
  list.setAttribute('aria-label', 'Addresses');
  const back = make('button', { type: 'button', textContent: 'Put back the agent’s version' });
  const close = make('button', { type: 'button', textContent: 'Close the editor' });
  const fill = () => {
    subject.value = String(ask.draft.subject ?? '');
    body.value = String(ask.draft.body ?? '');
    list.replaceChildren(...ask.draft.to.map((address) => {
      const remove = make('button', { type: 'button', textContent: 'Remove' });
      remove.setAttribute('aria-label', `Remove ${address}`);
      remove.dataset.address = address;
      return make('li', {}, make('span', { textContent: address }), remove);
    }));
  };
  subject.addEventListener('input', () => {
    if (ask.state !== 'open') return;
    ask.draft.subject = subject.value;
    draw(ask);
  });
  body.addEventListener('input', () => {
    if (ask.state !== 'open') return;
    ask.draft.body = body.value;
    draw(ask);
  });
  list.addEventListener('click', (e) => {
    const remove = e.target.closest('button[data-address]');
    if (!remove || ask.state !== 'open') return;
    ask.draft.to = ask.draft.to.filter((a) => a !== remove.dataset.address);
    const row = remove.closest('li');
    (row.nextElementSibling?.querySelector('button') ?? subject).focus();
    row.remove();
    draw(ask);
  });
  back.addEventListener('click', () => {
    if (ask.state !== 'open') return;
    ask.draft = structuredClone(ask.original);
    fill();
    draw(ask);
    say('The agent’s version is back.');
  });
  close.addEventListener('click', () => {
    ask.editing = false;
    draw(ask);
    parts.edit.focus();
  });
  fill();
  return {
    el: make('div', { className: 'editor' },
      make('label', { htmlFor: subject.id, textContent: 'Subject' }), subject,
      make('label', { htmlFor: body.id, textContent: 'Message' }), body,
      make('p', { className: 'label', textContent: 'Addresses' }), list,
      make('div', { className: 'acts' }, back, close)),
    subject, body, list, back,
  };
}

function buildCard(ask) {
  const title = make('h3', { id: `${ask.id}-title` });
  const el = make('div', { className: 'ask', tabIndex: -1 });
  el.setAttribute('role', 'group');
  el.setAttribute('aria-labelledby', title.id);
  const why = make('input', { id: `${ask.id}-why` });
  const parts = {
    title, warn: make('p', { className: 'warn' }), facts: make('dl'), changes: make('p', { className: 'changes' }),
    time: make('p', { className: 'time' }), note: make('p', { className: 'state' }), acts: make('div', { className: 'acts' }),
    approve: make('button', { type: 'button' }), decline: make('button', { type: 'button' }),
    edit: make('button', { type: 'button', textContent: 'Edit the email' }),
    reason: make('button', { type: 'button', textContent: 'Give a reason' }),
    again: make('button', { type: 'button', className: 'yes', textContent: 'Ask again' }),
    asking: make('div', { className: 'editor' }, make('label', { htmlFor: why.id, textContent: 'Reason, if you decline' }), why),
    editor: null,
  };
  parts.approve.addEventListener('click', () => decide(ask, 'approve'));
  parts.decline.addEventListener('click', () => decide(ask, 'decline'));
  parts.edit.addEventListener('click', () => {
    if (ask.state !== 'open') return;
    ask.editing = !ask.editing;
    draw(ask);
  });
  parts.reason.addEventListener('click', () => {
    ask.asking = !ask.asking;
    draw(ask);
    if (ask.asking) why.focus();
  });
  why.addEventListener('input', () => { ask.why = why.value; });
  parts.again.addEventListener('click', again);
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !ask.editing) return;
    ask.editing = false;
    draw(ask);
    parts.edit.focus();
  });
  parts.acts.append(parts.approve, parts.decline, parts.edit, parts.reason, parts.again);
  el.append(title, parts.warn, parts.facts, parts.changes, parts.time, parts.note, parts.asking, parts.acts);
  Object.assign(ask, { el, parts, why: '' });
  return el;
}

function draw(ask) {
  const { parts } = ask;
  const d = about(ask);
  const isOpen = ask.state === 'open';
  const edits = changes(ask);
  parts.title.textContent = d.title;
  parts.warn.textContent = mismatch(ask, d);
  parts.warn.hidden = !parts.warn.textContent;
  const rows = [...d.facts, ['Undo', d.undo ? `Can be undone for ${d.undo / 60} minutes` : 'Cannot be undone']];
  if (d.unknown) rows.push(['What it does', 'This app does not know']);
  parts.facts.replaceChildren(...rows.flatMap(([k, v]) => [make('dt', { textContent: k }), make('dd', { textContent: v })]));
  parts.changes.textContent = edits.length ? `Changed by you: ${edits.join(', ')}.` : '';
  parts.changes.hidden = !edits.length;
  drawTime(ask);
  const empty = ask.name === 'send_email' && ask.draft && Array.isArray(ask.draft.to) && !ask.draft.to.length;
  const notes = {
    sending: 'Sending your decision…',
    expired: 'This request has expired, so it can no longer be approved. Ask again to get a fresh one.',
  };
  parts.note.textContent = notes[ask.state] ?? (empty && isOpen ? 'There is no one left to send it to, so it cannot be approved.' : ask.note);
  parts.note.hidden = !parts.note.textContent;
  parts.approve.textContent = `Approve ${d.doing}`;
  parts.decline.textContent = `Decline ${d.doing}`;
  parts.approve.disabled = !isOpen || empty;
  parts.decline.disabled = !isOpen;
  for (const [button, value] of [[parts.approve, 'approve'], [parts.decline, 'decline']]) {
    if (together()) button.setAttribute('aria-pressed', String(ask.choice === value));
    else button.removeAttribute('aria-pressed');
    button.hidden = ask.state === 'taken';
  }
  parts.edit.hidden = !(d.editable && ask.canEdit) || !['open', 'expired'].includes(ask.state);
  parts.edit.disabled = !isOpen;
  parts.edit.setAttribute('aria-expanded', String(ask.editing));
  parts.reason.hidden = !isOpen;
  parts.reason.setAttribute('aria-expanded', String(ask.asking));
  parts.asking.hidden = !ask.asking || !isOpen;
  parts.again.hidden = ask.state !== 'expired';
  if (ask.editing && !parts.editor) {
    parts.editor = buildEditor(ask, parts);
    parts.changes.after(parts.editor.el);
  }
  if (parts.editor) {
    const { el, subject, body, list, back } = parts.editor;
    el.hidden = !ask.editing;
    subject.disabled = body.disabled = back.disabled = !isOpen;
    list.inert = !isOpen;
  }
}

function drawTime(ask) {
  ask.parts.time.textContent = ask.state === 'open' ? timeLeft(ask) : '';
  ask.parts.time.hidden = !ask.parts.time.textContent;
}

function buildBar() {
  const safe = make('button', { type: 'button', textContent: 'Approve what can be undone' });
  const go = make('button', { type: 'button', className: 'yes', textContent: 'Send decisions' });
  const missing = make('p', { id: 'missing', className: 'state' });
  go.setAttribute('aria-describedby', missing.id);
  safe.addEventListener('click', approveUndoable);
  go.addEventListener('click', sendAll);
  bar = make('div', { className: 'bar' }, make('div', { className: 'acts' }, safe, go), missing);
  bar.parts = { safe, go, missing };
  return bar;
}

function drawBar() {
  if (!bar) return;
  if (!open.some((a) => a.state === 'open' || a.state === 'sending')) {
    bar.remove();
    bar = null;
    return;
  }
  const { safe, go, missing } = bar.parts;
  const left = live().filter((a) => a.choice === null);
  missing.textContent = busy() ? 'Sending your decisions…' : left.length ? `Still to decide: ${joined(left.map((a) => about(a).title))}.` : `Ready to send ${count(live().length, 'decision', 'decisions')}.`;
  go.setAttribute('aria-disabled', String(busy() || left.length > 0));
  safe.disabled = busy() || !left.some((a) => about(a).undo > 0);
}

function drawAll() {
  for (const ask of open) if (ask.el?.isConnected) draw(ask);
  drawBar();
  runButton.setAttribute('aria-disabled', String(streaming || open.some((a) => a.state === 'open' || a.state === 'sending')));
  const any = open.some((a) => a.state === 'open');
  if (any && !beat) beat = setInterval(tickAll, 1000);
  if (!any && beat) {
    clearInterval(beat);
    beat = 0;
  }
}

function tickAll() {
  const warned = [];
  const ended = [];
  for (const ask of live()) {
    const ms = ask.expiresAt - Date.now();
    if (ms <= 0) {
      ask.state = 'expired';
      ended.push(ask);
    } else if (ms <= WARN_AT && !ask.warned) {
      ask.warned = true;
      warned.push(ask);
    }
    drawTime(ask);
  }
  if (ended.length) {
    drawAll();
    say(`Time ran out for ${joined(ended.map((a) => about(a).title))}. It can no longer be approved.`);
  } else if (warned.length) say(`About 30 seconds left to decide: ${joined(warned.map((a) => about(a).title))}.`);
}

function decide(ask, choice) {
  if (ask.state !== 'open') return;
  if (Date.now() >= ask.expiresAt) return tickAll();
  if (!together()) {
    ask.choice = choice;
    return sendAll();
  }
  ask.choice = ask.choice === choice ? null : choice;
  drawAll();
}

function approveUndoable() {
  const picked = live().filter((a) => a.choice === null && about(a).undo > 0);
  for (const ask of picked) ask.choice = 'approve';
  drawAll();
  const left = live().filter((a) => a.choice === null);
  say(`Approved ${joined(picked.map((a) => about(a).title)) || 'nothing new'}.${left.length ? ` Still to decide: ${joined(left.map((a) => about(a).title))}.` : ''}`);
}

function sendAll() {
  const waiting = live();
  if (!waiting.length || busy()) return;
  const missing = waiting.filter((a) => a.choice === null);
  if (missing.length) return say(`Still to decide: ${joined(missing.map((a) => about(a).title))}.`);
  if (waiting.some((a) => Date.now() >= a.expiresAt)) return tickAll();
  for (const ask of waiting) {
    ask.state = 'sending';
    ask.note = '';
  }
  drawAll();
  play(resume(waiting.map(toAnswer)));
}

function again() {
  if (streaming || busy()) return;
  const ids = open.filter((a) => a.state === 'expired').map((a) => a.id);
  for (const ask of open) ask.el?.remove();
  bar?.remove();
  bar = null;
  open = [];
  say('Asking the agent again.');
  play(start({ ...INPUT, again: ids }));
}

function addReceipt(ask, result) {
  const d = about(ask);
  const at = clock(Date.now());
  const item = make('li', { className: 'receipt', tabIndex: -1 });
  if (ask.choice === 'decline') {
    item.append(make('strong', { textContent: `Declined: ${d.title}.` }), ` Nothing was done. Declined by you at ${at}.`);
  } else {
    const edited = changes(ask).length ? ' Changed by you before it was sent.' : '';
    const problem = result?.error ? ` The tool reported a problem: ${result.error}` : result ? '' : ' No result was reported.';
    item.append(make('strong', { textContent: `${d.did}.` }), `${d.sent}${edited} Approved by you at ${at}.${problem}`);
    if (d.undo) offerUndo(ask, d, item);
  }
  receipts.append(item);
  nothing.hidden = true;
}

function offerUndo(ask, d, item) {
  const button = make('button', { type: 'button', textContent: `Undo ${d.doing}` });
  const gone = setTimeout(() => {
    if (!button.isConnected) return;
    button.replaceWith(' The time to undo it has passed.');
  }, d.undo * 1000);
  button.addEventListener('click', async () => {
    if (button.disabled) return;
    button.disabled = true;
    let ok = false;
    let message = 'The connection was lost.';
    try {
      for await (const event of send({ type: 'undo', toolCallId: ask.toolCallId })) {
        if (event.type === 'RUN_FINISHED') ok = true;
        if (event.type === 'RUN_ERROR') message = event.message;
      }
    } catch (error) {
      message = error.message;
    }
    if (!ok) {
      button.disabled = false;
      return say(`Could not undo it. ${message}`);
    }
    clearTimeout(gone);
    button.replaceWith(` Undone by you at ${clock(Date.now())}.`);
    item.focus();
    say(`Undone: ${d.did}.`);
  });
  item.append(' ', button);
}

function finish(ask, result) {
  ask.state = ask.choice === 'decline' ? 'declined' : 'done';
  ask.el.remove();
  addReceipt(ask, result);
  say(`${about(ask).did}.`);
}

function settled() {
  if (busy()) return;
  drawAll();
  const next = live().find((a) => a.choice === null);
  (next?.el ?? doneTitle).focus();
}

function failed(message, code) {
  const hit = open.filter((a) => a.state === 'sending');
  for (const ask of hit) {
    if (code === 'already_decided') {
      ask.state = 'taken';
      ask.note = `Someone else decided this first. ${message}`;
    } else {
      ask.state = 'open';
      ask.choice = null;
      ask.note = `That did not go through, so nothing was done. ${message}`;
    }
  }
  drawAll();
  say(hit.length ? hit[0].note : `The agent stopped: ${message}`);
}

function show(interrupts) {
  for (const ask of open) ask.el?.remove();
  bar?.remove();
  bar = null;
  open = interrupts.map(makeAsk);
  for (const ask of open) asksBox.append(buildCard(ask));
  if (together()) asksBox.append(buildBar());
  drawAll();
  const titles = open.map((a) => about(a).title);
  say(titles.length === 1 ? `Waiting for you: ${titles[0]}.` : `${titles.length} decisions are waiting for you: ${joined(titles)}.`);
}

function handle(event) {
  switch (event.type) {
    case 'TEXT_MESSAGE_START':
      words = make('p', { className: 'says' });
      talk.append(words);
      talk.hidden = false;
      return false;
    case 'TEXT_MESSAGE_CONTENT':
      if (!words) {
        words = make('p', { className: 'says' });
        talk.append(words);
        talk.hidden = false;
      }
      words.append(String(event.delta ?? ''));
      return false;
    case 'TEXT_MESSAGE_END':
      words = null;
      return false;
    case 'TOOL_CALL_START':
      calls.set(event.toolCallId, { name: event.toolCallName, text: '', args: null });
      return false;
    case 'TOOL_CALL_ARGS': {
      const call = calls.get(event.toolCallId);
      if (call) call.text += event.delta;
      return false;
    }
    case 'TOOL_CALL_END': {
      const call = calls.get(event.toolCallId);
      if (call) call.args = parse(call.text);
      return false;
    }
    case 'TOOL_CALL_RESULT': {
      const ask = open.find((a) => a.state === 'sending' && a.toolCallId === event.toolCallId);
      if (ask) {
        finish(ask, parse(event.content) ?? {});
        settled();
      }
      return false;
    }
    case 'RUN_FINISHED': {
      const finishing = open.filter((a) => a.state === 'sending');
      for (const ask of finishing) finish(ask, null);
      if (finishing.length) settled();
      if (event.outcome?.type === 'interrupt') show(event.outcome.interrupts ?? []);
      return true;
    }
    case 'RUN_ERROR':
      failed(String(event.message ?? 'The agent gave no reason.'), event.code);
      return true;
    default:
      return false;
  }
}

async function play(events) {
  streaming = true;
  drawAll();
  let ended = false;
  try {
    for await (const event of events) ended = handle(event) || ended;
  } catch (error) {
    failed(`The connection was lost. ${error.message}`);
    ended = true;
  }
  streaming = false;
  if (!ended) failed('The agent stopped without saying whether it worked.');
  drawAll();
}

runButton.addEventListener('click', () => {
  if (runButton.getAttribute('aria-disabled') === 'true') return say('The agent is already working on this.');
  play(start(INPUT));
});
