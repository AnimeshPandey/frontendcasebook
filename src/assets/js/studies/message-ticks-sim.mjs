// State is a fold over actions, so the player can go back by replaying.
export function start() {
  return { signal: true, friendOnline: true, sameId: true, loseNext: false, n: 0, outbox: [], server: [], friend: [], log: [] };
}

export const ticks = (m) => m.status;

const note = (s, text, kind) => s.log.push({ text, kind });

function deliver(s) {
  if (!s.friendOnline) return;
  for (const row of s.server) {
    if (s.friend.some((m) => m.id === row.id)) continue;
    s.friend.push({ id: row.id, text: row.text });
    const mine = s.outbox.find((m) => m.n === row.n && m.status === 'sent');
    if (mine) mine.status = 'delivered';
  }
}

function flush(s) {
  if (!s.signal) return;
  for (const m of s.outbox) {
    if (m.status !== 'clock') continue;
    m.tries += 1;
    const id = s.sameId ? m.id : `${m.id}-try${m.tries}`;
    const known = s.server.some((r) => r.id === id);
    if (!known) s.server.push({ id, n: m.n, text: m.text });
    deliver(s);
    if (s.loseNext) {
      s.loseNext = false;
      note(s, `send ${id}: stored, but the reply was lost`, 'bad');
      return; // nothing may overtake a message still waiting
    }
    note(s, known ? `send ${id}: server already has it` : `send ${id}: stored`, 'good');
    m.status = s.friend.some((f) => f.id === id) ? 'delivered' : 'sent';
  }
}

export function apply(s, action) {
  const i = action.indexOf(':');
  const verb = i < 0 ? action : action.slice(0, i);
  const arg = i < 0 ? '' : action.slice(i + 1);
  if (verb === 'reset') {
    Object.assign(s, start());
  } else if (verb === 'send') {
    const text = arg.trim();
    if (!text) return s;
    s.n += 1;
    s.outbox.push({ n: s.n, id: `m${s.n}`, text, status: 'clock', tries: 0 });
    note(s, `saved on phone as m${s.n}${s.signal ? '' : ', no signal'}`, 'local');
    flush(s);
  } else if (verb === 'signal') {
    s.signal = arg === 'on';
    note(s, s.signal ? 'signal is back' : 'signal lost', s.signal ? 'good' : 'bad');
    flush(s);
  } else if (verb === 'friend') {
    s.friendOnline = arg === 'on';
    deliver(s);
  } else if (verb === 'sameid') {
    s.sameId = arg === 'on';
  } else if (verb === 'lose') {
    s.loseNext = true;
  } else if (verb === 'retry') {
    flush(s);
  } else if (verb === 'read') {
    for (const m of s.outbox) if (m.status === 'delivered') m.status = 'read';
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, start());
