import { start, resume } from 'casebook/agent';
import { tools, pounds } from './tools.js';

const talk = document.querySelector('#talk');
const asksBox = document.querySelector('#asks');
const news = document.querySelector('#news');
const calls = new Map();
let open = [];

const n = (x) => x.toLocaleString('en-GB');
const say = (text) => { news.textContent = text; };

function add(parent, tag, text = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
}

function collect(event) {
  /* blocks */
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

function toAnswer(ask) {
  return { interruptId: ask.id, status: 'resolved', payload: { approved: ask.decision === 'approve' } };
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
  const free = ask.state === 'open';
  ask.approve.textContent = 'Approve ' + doing(ask);
  ask.decline.textContent = 'Decline ' + doing(ask);
  ask.approve.disabled = !free;
  ask.decline.disabled = !free;
}

function updateAll() {
  for (const ask of open) if (ask.box.isConnected) update(ask);
}

function showAsk(interrupt) {
  const call = calls.get(interrupt.toolCallId);
  const ask = {
    id: interrupt.id, message: interrupt.message, toolCallId: interrupt.toolCallId, name: call.name,
    draft: call.args, state: 'open', decision: null,
  };
  ask.box = document.createElement('div');
  ask.box.className = 'ask';
  ask.box.setAttribute('role', 'group');
  ask.box.setAttribute('aria-labelledby', ask.id + '-title');
  ask.heading = add(ask.box, 'h3');
  ask.heading.id = ask.id + '-title';
  ask.warning = add(ask.box, 'p');
  ask.facts = add(ask.box, 'dl');
  const acts = add(ask.box, 'div');
  acts.className = 'acts';
  ask.approve = add(acts, 'button');
  ask.approve.onclick = () => choose(ask, 'approve');
  ask.decline = add(acts, 'button');
  ask.decline.onclick = () => choose(ask, 'decline');
  asksBox.append(ask.box);
  return ask;
}

function showAll(interrupts) {
  asksBox.replaceChildren();
  open = interrupts.map(showAsk);
  updateAll();
  say('Waiting for you: ' + names(open) + '.');
}

function choose(ask, decision) {
  if (ask.state !== 'open') return;
  ask.decision = decision;
  play(resume([toAnswer(ask)]));
}

function finish() {
  for (const ask of open) {
    if (ask.state !== 'open' || ask.decision === null) continue;
    ask.state = 'done';
    ask.box.remove();
  }
}

async function play(events) {
  updateAll();
  for await (const event of events) {
    if (event.type === 'TEXT_MESSAGE_CONTENT') talk.append(event.delta);
    collect(event);
    if (event.type === 'RUN_ERROR') say(event.message);
    if (event.type === 'RUN_FINISHED') {
      finish();
      if (event.outcome?.type === 'interrupt') showAll(event.outcome.interrupts);
      else say('All decisions are done.');
    }
  }
}

document.querySelector('#run').onclick = () => {
  if (!open.some((a) => a.state === 'open')) play(start({ text: '18:40 cancelled' }));
};
