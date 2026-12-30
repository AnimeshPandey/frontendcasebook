import { get, post } from 'casebook/net';

const approvals = document.querySelector('#approvals');
const log = document.querySelector('#log');
const message = document.querySelector('[role="status"]');
const cards = new Map(); // One card per call.

const element = (name, text = '') => Object.assign(document.createElement(name), { textContent: text });

function show({ call, revision, action }) {
  let card = cards.get(call);
  if (card && card.revision >= revision) return; // A repeat.
  if (!card) {
    const box = element('div');
    const words = element('p');
    const yes = element('button', 'Approve');
    const no = element('button', 'Reject');
    yes.type = no.type = 'button';
    box.append(words, yes, no);
    approvals.append(box);
    card = { box, words, yes, no };
    cards.set(call, card);
    yes.addEventListener('click', () => decide(call, true));
    no.addEventListener('click', () => decide(call, false));
  } else message.textContent = 'The assistant changed this step. Read it again.';
  card.revision = revision;
  card.words.textContent = action;
}

async function decide(call, approved) {
  const card = cards.get(call);
  card.yes.disabled = card.no.disabled = true;
  try {
    // The revision is the one whose words are on the card.
    await post('/run/decision', { call, revision: card.revision, approved });
    card.yes.remove();
    card.no.remove();
    card.words.append(approved ? ' (approved)' : ' (rejected)');
  } catch (error) {
    card.yes.disabled = card.no.disabled = false;
    if (error.status === 409) show(error.body);
    else message.textContent = 'That did not go through. Try again.';
  }
}

async function follow(after = 0) {
  let next = after;
  try {
    const { events, last } = await get('/run?after=' + after);
    next = last;
    for (const event of events) {
      if (event.type === 'approval') show(event);
      else log.append(element('li', event.text));
    }
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  follow(next);
}

follow();
