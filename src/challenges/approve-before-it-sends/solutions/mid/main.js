import { start, resume, send } from 'casebook/agent';
import { tools, pounds } from './tools.js';

const INPUT = { text: '18:40 cancelled' };
const talk = document.querySelector('#talk');
const asksBox = document.querySelector('#asks');
const doneBox = document.querySelector('#done');
const news = document.querySelector('#news');
const runButton = document.querySelector('#run');

const calls = new Map();
let asks = [];
let bar = null;
let timer = 0;
let speech = null;
let playing = false;

const say = (text) => { news.textContent = text; };
const n = (x) => x.toLocaleString('en-GB');
const people = (x) => `${n(x)} ${x === 1 ? 'person' : 'people'}`;
const now = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const open = () => asks.filter((a) => a.state === 'open');
const busy = () => asks.some((a) => a.state === 'sending');
const list = (items) => items.join(', ');

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

function collect(event) {
  if (event.type === 'TOOL_CALL_START') calls.set(event.toolCallId, { name: event.toolCallName, text: '' });
  if (event.type === 'TOOL_CALL_ARGS') calls.get(event.toolCallId).text += event.delta;
  if (event.type === 'TOOL_CALL_END') {
    const call = calls.get(event.toolCallId);
    call.args = JSON.parse(call.text);
  }
}

function describe(ask) {
  const { name, draft: args } = ask;
  const undo = tools[name]?.undo ?? 0;
  if (name === 'send_email') {
    const more = args.to.length > 3 ? ` and ${n(args.to.length - 3)} more` : '';
    return { undo, count: args.to.length, title: `Send an email to ${people(args.to.length)}`, verb: `sending to ${people(args.to.length)}`,
      facts: [['To', `${args.to.slice(0, 3).join(', ')}${more}`], ['Subject', args.subject]], done: `Sent an email to ${people(args.to.length)}. Subject: “${args.subject}”.` };
  }
  if (name === 'refund') {
    return { undo, count: args.count, title: `Refund ${pounds(args.total)} to ${people(args.count)}`, verb: `refunding ${pounds(args.total)} to ${people(args.count)}`,
      facts: [['To', people(args.count)], ['Total', pounds(args.total)]], done: `Refunded ${pounds(args.total)} to ${people(args.count)}.` };
  }
  if (name === 'add_note') {
    return { undo, title: 'Add a note to the sailing', verb: 'adding the note', facts: [['Note', args.text]], done: `Added a note: “${args.text}”.` };
  }
  return { undo: 0, title: `Run ${name}, which this app does not know`, verb: `running ${name}`, facts: [['Arguments', JSON.stringify(args)]], done: `Ran ${name}.` };
}

function edits(ask) {
  if (ask.name !== 'send_email') return [];
  const out = [];
  const gone = ask.original.to.length - ask.draft.to.length;
  if (gone) out.push(`${n(gone)} ${gone === 1 ? 'address' : 'addresses'} removed`);
  if (ask.draft.subject !== ask.original.subject) out.push('new subject');
  if (ask.draft.body !== ask.original.body) out.push('message edited');
  return out;
}

function toAnswer(ask) {
  if (ask.choice === 'decline') return { interruptId: ask.id, status: 'resolved', payload: { approved: false } };
  return { interruptId: ask.id, status: 'resolved', payload: edits(ask).length ? { approved: true, editedArgs: structuredClone(ask.draft) } : { approved: true } };
}

function secondsLeft(ask) {
  return Math.ceil((ask.expiresAt - Date.now()) / 1000);
}

function draw(ask) {
  const d = describe(ask);
  const { parts } = ask;
  const said = (ask.message.match(/(?<![\d:,])\d[\d,]*(?![\d:])/g) ?? []).map((x) => Number(x.replace(/,/g, '')));
  const wrong = d.count !== undefined && said.length && !said.includes(d.count);
  const s = secondsLeft(ask);
  const changed = edits(ask);
  const many = asks.length > 1;
  parts.title.textContent = d.title;
  parts.warn.textContent = wrong ? `The agent said ${n(said[0])}. The real number is ${n(d.count)}.` : '';
  parts.facts.replaceChildren(...[...d.facts, ['Undo', d.undo ? `Can be undone for ${d.undo / 60} minutes` : 'Cannot be undone']]
    .flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]));
  parts.changes.textContent = changed.length ? `Changed by you: ${list(changed)}.` : '';
  parts.time.textContent = ask.state !== 'open' ? '' : s > 30 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} left to decide` : `${s} seconds left to decide`;
  parts.state.textContent = { sending: 'Sending…', expired: 'Time ran out. It can no longer be approved.', taken: ask.note }[ask.state] ?? ask.note;
  parts.approve.textContent = `Approve ${d.verb}`;
  parts.decline.textContent = `Decline ${d.verb}`;
  parts.approve.disabled = ask.state !== 'open' || (ask.name === 'send_email' && !ask.draft.to.length);
  parts.decline.disabled = ask.state !== 'open';
  for (const [button, value] of [[parts.approve, 'approve'], [parts.decline, 'decline']]) {
    if (many) button.setAttribute('aria-pressed', String(ask.choice === value));
  }
  parts.again.hidden = ask.state !== 'expired';
  if (parts.editor) for (const field of parts.editor.querySelectorAll('input, textarea, button')) field.disabled = ask.state !== 'open';
}

function drawAll() {
  for (const ask of asks) if (ask.el.isConnected) draw(ask);
  if (bar) {
    const left = open().filter((a) => a.choice === null);
    bar.note.textContent = left.length ? `Still to decide: ${list(left.map((a) => describe(a).title))}.` : 'Ready to send.';
  }
  runButton.setAttribute('aria-disabled', String(playing || busy() || open().length > 0));
}

function editor(ask) {
  const id = ask.id;
  const subject = el('input', { id: `${id}-subject` });
  const body = el('textarea', { id: `${id}-body`, rows: 4 });
  const rows = el('ul', { className: 'list' });
  const fill = () => {
    subject.value = ask.draft.subject;
    body.value = ask.draft.body;
    rows.replaceChildren(...ask.draft.to.map((address) => {
      const remove = el('button', { textContent: 'Remove', type: 'button' });
      remove.setAttribute('aria-label', `Remove ${address}`);
      remove.onclick = () => {
        if (ask.state !== 'open') return;
        ask.draft.to = ask.draft.to.filter((a) => a !== address);
        remove.parentNode.remove();
        draw(ask);
      };
      return el('li', {}, `${address} `, remove);
    }));
  };
  subject.oninput = () => { ask.draft.subject = subject.value; draw(ask); };
  body.oninput = () => { ask.draft.body = body.value; draw(ask); };
  const back = el('button', { textContent: 'Put back the agent’s version', type: 'button' });
  back.onclick = () => {
    ask.draft = structuredClone(ask.original);
    fill();
    draw(ask);
  };
  fill();
  return el('div', { className: 'editor' },
    el('label', { htmlFor: subject.id, textContent: 'Subject' }), subject,
    el('label', { htmlFor: body.id, textContent: 'Message' }), body, rows, back);
}

function card(ask) {
  const title = el('h3', { id: `${ask.id}-title` });
  const parts = {
    title, warn: el('p', { className: 'warn' }), facts: el('dl'), changes: el('p'), time: el('p'), state: el('p'),
    approve: el('button', { type: 'button' }), decline: el('button', { type: 'button' }),
    edit: el('button', { type: 'button', textContent: 'Edit the email' }),
    again: el('button', { type: 'button', textContent: 'Ask again' }),
  };
  parts.approve.onclick = () => decide(ask, 'approve');
  parts.decline.onclick = () => decide(ask, 'decline');
  parts.again.onclick = again;
  parts.edit.onclick = () => {
    if (ask.state !== 'open') return;
    if (!parts.editor) parts.changes.after((parts.editor = editor(ask)));
    else parts.editor.hidden = !parts.editor.hidden;
  };
  parts.edit.hidden = ask.name !== 'send_email';
  ask.parts = parts;
  ask.el = el('div', { className: 'ask' }, title, parts.warn, parts.facts, parts.changes, parts.time, parts.state,
    el('div', { className: 'acts' }, parts.approve, parts.decline, parts.edit, parts.again));
  ask.el.setAttribute('role', 'group');
  ask.el.setAttribute('aria-labelledby', title.id);
  return ask.el;
}

function show(interrupts) {
  asksBox.replaceChildren();
  bar = null;
  asks = interrupts.map((i) => {
    const call = calls.get(i.toolCallId);
    return { id: i.id, message: i.message ?? '', toolCallId: i.toolCallId, name: call.name, original: call.args, draft: structuredClone(call.args),
      expiresAt: Date.parse(i.expiresAt), state: 'open', choice: null, note: '', warned: false };
  });
  for (const ask of asks) asksBox.append(card(ask));
  if (asks.length > 1) {
    const safe = el('button', { type: 'button', textContent: 'Approve what can be undone' });
    const go = el('button', { type: 'button', className: 'yes', textContent: 'Send decisions' });
    safe.onclick = () => {
      for (const ask of open()) if (ask.choice === null && describe(ask).undo) ask.choice = 'approve';
      drawAll();
    };
    go.onclick = sendAll;
    bar = el('div', { className: 'acts' }, safe, go);
    bar.note = el('p');
    bar.append(bar.note);
    asksBox.append(bar);
  }
  drawAll();
  say(`Waiting for you: ${list(asks.map((a) => describe(a).title))}.`);
  clearInterval(timer);
  timer = setInterval(tick, 1000);
}

function tick() {
  for (const ask of open()) {
    const s = secondsLeft(ask);
    if (s <= 0) {
      ask.state = 'expired';
      say(`Time ran out for ${describe(ask).title}. It can no longer be approved.`);
    } else if (s <= 30 && !ask.warned) {
      ask.warned = true;
      say(`About 30 seconds left to decide: ${describe(ask).title}.`);
    }
  }
  drawAll();
  if (!open().length) clearInterval(timer);
}

function decide(ask, choice) {
  if (ask.state !== 'open') return;
  if (Date.now() >= ask.expiresAt) return tick();
  if (asks.length > 1) {
    ask.choice = ask.choice === choice ? null : choice;
    return drawAll();
  }
  ask.choice = choice;
  sendAll();
}

function sendAll() {
  const waiting = open();
  if (!waiting.length || busy()) return;
  const left = waiting.filter((a) => a.choice === null);
  if (left.length) return say(`Still to decide: ${list(left.map((a) => describe(a).title))}.`);
  if (waiting.some((a) => Date.now() >= a.expiresAt)) return tick();
  for (const ask of waiting) ask.state = 'sending';
  play(resume(waiting.map(toAnswer)));
}

function again() {
  if (busy()) return;
  const ids = asks.map((a) => a.id);
  asksBox.replaceChildren();
  asks = [];
  play(start({ ...INPUT, again: ids }));
}

function receipt(ask) {
  const d = describe(ask);
  const line = el('p', { className: 'receipt' });
  if (ask.choice === 'decline') line.append(`Declined: ${d.title}. Nothing was done. Declined by you at ${now()}.`);
  else {
    line.append(`${d.done}${edits(ask).length ? ' Changed by you before it was sent.' : ''} Approved by you at ${now()}. `);
    if (d.undo) {
      const undo = el('button', { type: 'button', textContent: `Undo ${d.verb}` });
      const end = setTimeout(() => undo.replaceWith('The time to undo it has passed.'), d.undo * 1000);
      undo.onclick = async () => {
        if (undo.disabled) return;
        undo.disabled = true;
        for await (const event of send({ type: 'undo', toolCallId: ask.toolCallId })) {
          if (event.type === 'RUN_FINISHED') {
            clearTimeout(end);
            undo.replaceWith(`Undone by you at ${now()}.`);
          }
          if (event.type === 'RUN_ERROR') {
            undo.disabled = false;
            say(`Could not undo it: ${event.message}`);
          }
        }
      };
      line.append(undo);
    }
  }
  doneBox.append(line);
}

function handle(event) {
  if (event.type === 'TEXT_MESSAGE_START') {
    speech = el('p', { className: 'words' });
    talk.append(el('div', { className: 'says' }, el('p', { className: 'who', textContent: 'From the agent, not checked:' }), speech));
  }
  if (event.type === 'TEXT_MESSAGE_CONTENT') speech.append(event.delta);
  collect(event);
  if (event.type === 'RUN_FINISHED') {
    for (const ask of asks.filter((a) => a.state === 'sending')) {
      ask.state = ask.choice === 'decline' ? 'declined' : 'done';
      ask.el.remove();
      receipt(ask);
    }
    if (event.outcome?.type === 'interrupt') show(event.outcome.interrupts);
    else say('Everything you decided is done.');
  }
  if (event.type === 'RUN_ERROR') {
    for (const ask of asks.filter((a) => a.state === 'sending')) {
      ask.state = event.code === 'already_decided' ? 'taken' : 'open';
      ask.choice = null;
      ask.note = event.code === 'already_decided' ? `Someone else decided this first. ${event.message}` : `Not sent, so nothing was done. ${event.message}`;
    }
    say(event.message);
  }
}

async function play(events) {
  playing = true;
  drawAll();
  try {
    for await (const event of events) {
      handle(event);
      drawAll();
    }
  } catch (error) {
    for (const ask of asks.filter((a) => a.state === 'sending')) {
      ask.state = 'open';
      ask.note = `The connection was lost, so nothing is shown as done. ${error.message}`;
    }
  }
  playing = false;
  drawAll();
}

runButton.onclick = () => {
  if (runButton.getAttribute('aria-disabled') !== 'true') play(start(INPUT));
};
