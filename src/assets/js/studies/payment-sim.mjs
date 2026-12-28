export const PRICE = 480;

export const start = () => ({
  screen: 'ready',
  fault: 'none',
  honest: false,
  sameId: false,
  id: null,
  tries: 0,
  server: {},
  charges: [],
  log: [],
});

const cut = (s) => s.fault === 'lost-request' || s.fault === 'lost-reply';
const note = (s, kind, text) => s.log.push({ kind, text });
const unsure = (s) => (s.honest ? 'checking' : 'failed');

function hear(s) {
  const status = s.server[s.id];
  note(s, 'in', `server: ${s.id} is ${status}`);
  if (status === 'declined') {
    s.id = null;
    s.screen = 'failed';
  } else {
    s.screen = status === 'paid' ? 'paid' : unsure(s);
  }
}

function pay(s) {
  if (['closed', 'paid', 'checking'].includes(s.screen)) return;
  if (!s.sameId || !s.id) {
    s.tries += 1;
    s.id = `pay-${s.tries}`;
  }
  note(s, 'out', `phone: pay ₹${PRICE} as ${s.id}`);
  if (s.fault === 'lost-request') {
    note(s, 'bad', 'the request never arrived');
    s.screen = unsure(s);
    return;
  }
  if (s.server[s.id]) {
    note(s, 'good', `server: seen ${s.id} before, same answer, no new charge`);
  } else if (s.fault === 'declined') {
    s.server[s.id] = 'declined';
  } else {
    s.server[s.id] = s.fault === 'slow' ? 'processing' : 'paid';
    s.charges.push(s.id);
    note(s, 'money', `bank: ₹${PRICE} left the account`);
  }
  if (s.fault === 'lost-reply') {
    note(s, 'bad', 'the reply was lost');
    s.screen = unsure(s);
    return;
  }
  hear(s);
}

function check(s) {
  if (s.screen !== 'checking') return;
  note(s, 'out', `phone: what happened to ${s.id}?`);
  if (cut(s)) note(s, 'bad', 'no answer');
  else if (s.server[s.id]) hear(s);
  else {
    note(s, 'in', `server: never got ${s.id}`);
    s.screen = 'ready';
  }
}

export function apply(state, action) {
  if (action === 'reset') return start();
  const s = structuredClone(state);
  const [verb, value] = action.split(':');
  if (verb === 'fault') s.fault = value;
  if (verb === 'honest') s.honest = value === 'on';
  if (verb === 'sameid') s.sameId = value === 'on';
  if (verb === 'pay') pay(s);
  if (verb === 'check') check(s);
  if (verb === 'close') s.screen = 'closed';
  if (verb === 'open' && s.screen === 'closed') {
    if (s.honest && s.id) {
      s.screen = 'checking';
      check(s);
    } else {
      s.id = null;
      s.screen = 'ready';
    }
  }
  if (verb === 'settle') {
    for (const [id, status] of Object.entries(s.server)) {
      if (status !== 'processing') continue;
      s.server[id] = 'paid';
      note(s, 'good', `bank tells the server: ${id} is paid`);
    }
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, start());
