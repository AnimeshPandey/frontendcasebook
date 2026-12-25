import { start, resume, send } from 'casebook/agent';
import { tools, pounds } from './tools.js';

const talk = document.querySelector('#talk');
const asksBox = document.querySelector('#asks');
const doneBox = document.querySelector('#done');
const news = document.querySelector('#news');
const calls = new Map();
let open = [];
let sending = false;
let timer = 0;
let bar = null;
let bubble = null;

const n = (x) => x.toLocaleString('en-GB');
const say = (text) => { news.textContent = text; };
const time = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function add(parent, tag, text = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
}

function collect(event) {
  if (event.type === 'TOOL_CALL_START') {
    calls.set(event.toolCallId, { name: event.toolCallName, text: '' });
  }
  if (event.type === 'TOOL_CALL_ARGS') calls.get(event.toolCallId).text += event.delta;
  if (event.type === 'TOOL_CALL_END') {
    const call = calls.get(event.toolCallId);
    call.args = JSON.parse(call.text);
  }
}

function people(count) {
  return n(count) + (count === 1 ? ' person' : ' people');
}

function title(ask) {
  const args = ask.draft;
  if (ask.name === 'send_email') return 'Send an email to ' + people(args.to.length);
  if (ask.name === 'refund') return 'Refund ' + pounds(args.total) + ' to ' + people(args.count);
  return tools[ask.name]?.label ?? ask.name;
}

function doing(ask) {
  const args = ask.draft;
  if (ask.name === 'send_email') return 'sending to ' + people(args.to.length);
  if (ask.name === 'refund') return 'refunding ' + pounds(args.total) + ' to ' + people(args.count);
  return 'adding the note';
}

function names(list) {
  return list.map(title).join(', ');
}

function changes(ask) {
  if (ask.name !== 'send_email') return [];
  const out = [];
  const removed = ask.original.to.length - ask.draft.to.length;
  if (removed) out.push(n(removed) + (removed === 1 ? ' address removed' : ' addresses removed'));
  if (ask.draft.subject !== ask.original.subject) out.push('new subject');
  if (ask.draft.body !== ask.original.body) out.push('message edited');
  return out;
}

function toAnswer(ask) {
  const payload = { approved: ask.decision === 'approve' };
  if (payload.approved && changes(ask).length) payload.editedArgs = ask.draft;
  return { interruptId: ask.id, status: 'resolved', payload };
}

function facts(ask) {
  const args = ask.draft;
  const undo = tools[ask.name]?.undo ? 'Can be undone for ' + tools[ask.name].undo / 60 + ' minutes' : 'Cannot be undone';
  if (ask.name === 'send_email') {
    const more = args.to.length > 3 ? ' and ' + n(args.to.length - 3) + ' more' : '';
    return [['To', args.to.slice(0, 3).join(', ') + more], ['Subject', args.subject], ['Undo', undo]];
  }
  if (ask.name === 'refund') return [['To', people(args.count)], ['Total', pounds(args.total)], ['Undo', undo]];
  return [['Note', args.text], ['Undo', undo]];
}

function timeLeft(ask) {
  const seconds = Math.ceil((ask.expiresAt - Date.now()) / 1000);
  if (seconds > 30) return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') + ' left to decide';
  return seconds + ' seconds left to decide';
}

function update(ask) {
  const said = Number((ask.message.match(/\b\d[\d,]*\b(?!:)/) ?? ['0'])[0].replace(/,/g, ''));
  const real = ask.name === 'send_email' ? ask.draft.to.length : ask.name === 'refund' ? ask.draft.count : 0;
  ask.heading.textContent = title(ask);
  ask.warning.textContent = real && said && said !== real ? 'The agent said ' + n(said) + ', but this goes to ' + people(real) + '.' : '';
  ask.facts.replaceChildren();
  for (const [key, value] of facts(ask)) {
    add(ask.facts, 'dt', key);
    add(ask.facts, 'dd', value);
  }
  const changed = changes(ask);
  ask.changes.textContent = changed.length ? 'Changed by you: ' + changed.join(', ') + '.' : '';
  ask.time.textContent = ask.state === 'open' ? timeLeft(ask) : '';
  const many = open.length > 1;
  const free = ask.state === 'open' && !sending;
  ask.approve.textContent = 'Approve ' + doing(ask);
  ask.decline.textContent = 'Decline ' + doing(ask);
  ask.approve.disabled = !free || (ask.name === 'send_email' && ask.draft.to.length === 0);
  ask.decline.disabled = !free;
  for (const [button, value] of [[ask.approve, 'approve'], [ask.decline, 'decline']]) {
    if (many) button.setAttribute('aria-pressed', String(ask.decision === value));
  }
  ask.again.hidden = ask.state !== 'expired';
}

function updateAll() {
  for (const ask of open) if (ask.box.isConnected) update(ask);
  if (bar) {
    const missing = open.filter((a) => a.state === 'open' && a.decision === null);
    bar.note.textContent = missing.length ? 'Still to decide: ' + names(missing) + '.' : 'Ready to send.';
  }
}

function edit(ask) {
  if (ask.editor) {
    ask.editor.hidden = !ask.editor.hidden;
    return;
  }
  const editor = document.createElement('div');
  editor.className = 'editor';
  const subjectLabel = add(editor, 'label', 'Subject');
  const subject = add(editor, 'input');
  subject.id = ask.id + '-subject';
  subjectLabel.htmlFor = subject.id;
  const bodyLabel = add(editor, 'label', 'Message');
  const body = add(editor, 'textarea');
  body.id = ask.id + '-body';
  bodyLabel.htmlFor = body.id;
  const list = add(editor, 'ul');
  list.className = 'list';
  const putBack = add(editor, 'button', 'Put back the agent’s version');
  function fill() {
    subject.value = ask.draft.subject;
    body.value = ask.draft.body;
    list.replaceChildren();
    for (const address of ask.draft.to) {
      const row = add(list, 'li', address + ' ');
      const remove = add(row, 'button', 'Remove');
      remove.setAttribute('aria-label', 'Remove ' + address);
      remove.onclick = () => {
        if (ask.state !== 'open') return;
        ask.draft.to = ask.draft.to.filter((a) => a !== address);
        row.remove();
        update(ask);
      };
    }
  }
  subject.oninput = () => {
    ask.draft.subject = subject.value;
    update(ask);
  };
  body.oninput = () => {
    ask.draft.body = body.value;
    update(ask);
  };
  putBack.onclick = () => {
    ask.draft = structuredClone(ask.original);
    fill();
    update(ask);
  };
  fill();
  ask.editor = editor;
  ask.changes.after(editor);
}

function showAsk(interrupt) {
  const call = calls.get(interrupt.toolCallId);
  const ask = {
    id: interrupt.id, message: interrupt.message, toolCallId: interrupt.toolCallId, name: call.name,
    original: call.args, draft: structuredClone(call.args), expiresAt: Date.parse(interrupt.expiresAt),
    state: 'open', decision: null, warned: false,
  };
  ask.box = document.createElement('div');
  ask.box.className = 'ask';
  ask.box.setAttribute('role', 'group');
  ask.box.setAttribute('aria-labelledby', ask.id + '-title');
  ask.heading = add(ask.box, 'h3');
  ask.heading.id = ask.id + '-title';
  ask.warning = add(ask.box, 'p');
  ask.facts = add(ask.box, 'dl');
  ask.changes = add(ask.box, 'p');
  ask.time = add(ask.box, 'p');
  ask.status = add(ask.box, 'p');
  const acts = add(ask.box, 'div');
  acts.className = 'acts';
  ask.approve = add(acts, 'button');
  ask.approve.onclick = () => choose(ask, 'approve');
  ask.decline = add(acts, 'button');
  ask.decline.onclick = () => choose(ask, 'decline');
  if (ask.name === 'send_email') add(acts, 'button', 'Edit the email').onclick = () => edit(ask);
  ask.again = add(acts, 'button', 'Ask again');
  ask.again.onclick = askAgain;
  asksBox.append(ask.box);
  return ask;
}

function showAll(interrupts) {
  asksBox.replaceChildren();
  bar = null;
  open = interrupts.map(showAsk);
  if (open.length > 1) {
    bar = add(asksBox, 'div');
    bar.className = 'acts';
    add(bar, 'button', 'Approve what can be undone').onclick = approveUndoable;
    add(bar, 'button', 'Send decisions').onclick = () => {
      if (!open.some((a) => a.state === 'expired')) sendAll();
    };
    bar.note = add(bar, 'p');
  }
  updateAll();
  say('Waiting for you: ' + names(open) + '.');
  clearInterval(timer);
  timer = setInterval(countDown, 1000);
}

function countDown() {
  for (const ask of open) {
    if (ask.state !== 'open' || sending) continue;
    const left = ask.expiresAt - Date.now();
    if (left <= 0) {
      ask.state = 'expired';
      ask.status.textContent = 'Time ran out. This can no longer be approved.';
      say('Time ran out for ' + title(ask) + '. It can no longer be approved.');
    } else if (left <= 30000 && !ask.warned) {
      ask.warned = true;
      say('About 30 seconds left to decide: ' + title(ask) + '.');
    }
    update(ask);
  }
  if (!open.some((a) => a.state === 'open')) clearInterval(timer);
}

function choose(ask, decision) {
  if (ask.state !== 'open' || sending) return;
  if (Date.now() >= ask.expiresAt) return countDown();
  ask.decision = ask.decision === decision && open.length > 1 ? null : decision;
  if (open.length === 1) sendAll();
  else updateAll();
}

function approveUndoable() {
  for (const ask of open) {
    if (ask.state === 'open' && ask.decision === null && tools[ask.name]?.undo) ask.decision = 'approve';
  }
  updateAll();
}

function sendAll() {
  const missing = open.filter((a) => a.decision === null);
  if (missing.length) return say('Still to decide: ' + names(missing));
  if (sending) return;
  sending = true;
  play(resume(open.map(toAnswer)));
}

function askAgain() {
  if (sending) return;
  const ids = open.map((a) => a.id);
  asksBox.replaceChildren();
  open = [];
  play(start({ text: '18:40 cancelled', again: ids }));
}

function receipt(ask) {
  const line = add(doneBox, 'p');
  if (ask.decision === 'decline') {
    line.textContent = 'Declined: ' + title(ask) + '. Nothing was done. Declined by you at ' + time() + '.';
    return;
  }
  const what = ask.name === 'send_email' ? 'Sent an email to ' + people(ask.draft.to.length) + '. Subject: “' + ask.draft.subject + '”.'
    : ask.name === 'refund' ? 'Refunded ' + pounds(ask.draft.total) + ' to ' + people(ask.draft.count) + '.'
      : 'Added a note: “' + ask.draft.text + '”.';
  line.textContent = what + ' Approved by you at ' + time() + '. ';
  if (!tools[ask.name]?.undo) return;
  const undo = add(line, 'button', 'Undo adding the note');
  const stop = setTimeout(() => undo.remove(), tools[ask.name].undo * 1000);
  undo.onclick = async () => {
    undo.disabled = true;
    for await (const event of send({ type: 'undo', toolCallId: ask.toolCallId })) {
      if (event.type === 'RUN_FINISHED') {
        clearTimeout(stop);
        undo.replaceWith('Undone at ' + time() + '.');
        say('The note was undone.');
      }
      if (event.type === 'RUN_ERROR') say('Could not undo: ' + event.message);
    }
  };
}

function finish() {
  for (const ask of open) {
    if (ask.state !== 'open' || ask.decision === null) continue;
    ask.state = 'done';
    ask.box.remove();
    receipt(ask);
  }
}

function fail(event) {
  for (const ask of open) {
    if (ask.state !== 'open') continue;
    if (event.code === 'already_decided') {
      ask.state = 'taken';
      ask.status.textContent = 'Someone else decided this first. ' + event.message;
    } else {
      ask.decision = null;
      ask.status.textContent = 'That did not go through, so nothing was done. ' + event.message;
    }
  }
  say(event.message);
  updateAll();
}

function speak(event) {
  if (event.type === 'TEXT_MESSAGE_START') {
    bubble = add(talk, 'div');
    bubble.className = 'says';
    add(bubble, 'p', 'The agent wrote this. The app has not checked it.').className = 'who';
    bubble.words = add(bubble, 'p');
  }
  if (event.type === 'TEXT_MESSAGE_CONTENT') bubble.words.append(event.delta);
}

async function play(events) {
  updateAll();
  for await (const event of events) {
    speak(event);
    collect(event);
    if (event.type === 'RUN_ERROR') {
      sending = false;
      fail(event);
    }
    if (event.type === 'RUN_FINISHED') {
      sending = false;
      finish();
      if (event.outcome?.type === 'interrupt') showAll(event.outcome.interrupts);
      else say('All decisions are done.');
    }
  }
}

document.querySelector('#run').onclick = () => {
  if (!sending && !open.some((a) => a.state === 'open')) play(start({ text: '18:40 cancelled' }));
};
