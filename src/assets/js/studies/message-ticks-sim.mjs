// State is a fold over actions, so the player can go back by replaying.
export function start() {
  return { signal: true, friendOnline: true, sameId: true, loseNext: false, n: 0, outbox: [], server: [], friend: [], log: [] };
}

export const ticks = (m) => m.status;

const note = (s, text, kind) => s.log.push({ text, kind });

function deliver(s) {
  if (!s.friendOnline) return;
  for (const { id, n, text } of s.server) {
    if (!s.friend.some((m) => m.id === id)) s.friend.push({ id, n, text, read: false });
  }
}

// Her phone only hears about delivery and reading while it has signal.
function sync(s) {
  if (!s.signal) return;
  for (const m of s.outbox) {
    const copies = m.status === 'clock' ? [] : s.friend.filter((f) => f.n === m.n);
    if (copies.length) m.status = copies.some((f) => f.read) ? 'read' : 'delivered';
  }
}

function flush(s) {
  if (!s.signal) return;
  for (const m of s.outbox) {
    if (m.status !== 'clock') continue;
    m.tries += 1;
    const id = s.sameId || m.tries === 1 ? m.id : `${m.id}-try${m.tries}`;
    const known = s.server.some((r) => r.id === id);
    if (!known) s.server.push({ id, n: m.n, text: m.text });
    if (s.loseNext) {
      s.loseNext = false;
      note(s, `send ${id}: stored, but the reply was lost`, 'bad');
      return; // nothing may overtake a message still waiting
    }
    note(s, known ? `send ${id}: server already has it` : `send ${id}: stored`, 'good');
    m.status = 'sent';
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
  } else if (verb === 'sameid') {
    s.sameId = arg === 'on';
  } else if (verb === 'lose') {
    s.loseNext = true;
  } else if (verb === 'retry') {
    flush(s);
  } else if (verb === 'read') {
    if (s.friendOnline) for (const f of s.friend) f.read = true;
  }
  deliver(s);
  sync(s);
  return s;
}

export const run = (actions) => actions.reduce(apply, start());
