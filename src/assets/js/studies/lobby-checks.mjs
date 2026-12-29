export const load = (code) => new Function(`${code}\nreturn createMatch;`)();

const PLAYERS = ['tomas', 'ines', 'bo', 'kofi'];

// A stand-in server with a clock the checks move by hand.
function world(create) {
  let now = 1000;
  let timers = [];
  const w = { sent: [], started: [], requeued: [], released: [] };
  const match = create({
    players: [...PLAYERS],
    now: () => now,
    later: (fn, ms) => timers.push({ at: now + ms, fn }),
    send: (id, message) => w.sent.push({ id, ...message }),
    start: (ids) => w.started.push([...ids]),
    requeue: (id) => w.requeued.push(id),
    release: (id) => w.released.push(id),
  });
  w.match = match;
  w.yes = (...ids) => ids.forEach((id) => match.accept(id));
  w.pass = (ms) => {
    const end = now + ms;
    for (;;) {
      timers.sort((a, b) => a.at - b.at);
      if (!timers.length || timers[0].at > end) break;
      const next = timers.shift();
      now = next.at;
      next.fn();
    }
    now = end;
  };
  // The clock moves but the waiting timers have not run yet.
  w.stall = (ms) => { now += ms; };
  w.queue = () => [...w.requeued].sort().join();
  return w;
}

const full = (w) => w.started.length === 1 && [...w.started[0]].sort().join() === [...PLAYERS].sort().join();

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!body(() => world(create));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('The match starts once, and only when all four have accepted', (make) => {
    const w = make();
    w.yes('tomas', 'ines', 'bo', 'tomas', 'zed');
    w.pass(2000);
    if (w.started.length) return false;
    w.yes('kofi');
    w.yes('kofi');
    w.pass(120000);
    return full(w) && !w.requeued.length && !w.released.length;
  }),
  check('When time runs out, only those who accepted go back to the queue', (make) => {
    const w = make();
    w.yes('tomas', 'ines');
    w.match.drop('bo');
    w.pass(9999);
    if (w.requeued.length) return false;
    w.pass(1001);
    if (w.queue() !== 'ines,tomas') return false;
    const before = w.sent.length;
    w.match.back('tomas');
    if (w.sent.slice(before).some((m) => m.type === 'found')) return false;
    w.yes('bo', 'kofi', 'tomas');
    w.pass(120000);
    return !w.started.length && !w.released.length && w.queue() === 'ines,tomas';
  }),
  check('A decline ends it at once, and nobody else loses their turn', (make) => {
    const w = make();
    w.yes('tomas');
    w.match.decline('zed');
    if (w.requeued.length) return false;
    w.match.decline('bo');
    if (w.queue() !== 'ines,kofi,tomas') return false;
    w.yes(...PLAYERS);
    w.match.decline('ines');
    w.pass(120000);
    return !w.started.length && w.queue() === 'ines,kofi,tomas';
  }),
  check('Everyone is told when it ends, and a late yes does not count', (make) => {
    const w = make();
    const told = w.sent.map((m) => m.id).sort().join();
    if (told !== [...PLAYERS].sort().join() || !w.sent.every((m) => m.type === 'found' && m.endsAt === 11000)) return false;
    w.stall(11000);
    w.yes(...PLAYERS);
    if (w.started.length) return false;
    const late = make();
    late.stall(11000);
    late.match.decline('bo');
    if (late.requeued.length) return false;
    const inTime = make();
    inTime.pass(9999);
    inTime.yes(...PLAYERS);
    return full(inTime);
  }),
  check('A player who comes back is told where things stand', (make) => {
    const w = make();
    w.yes('bo');
    w.match.drop('bo');
    w.pass(3000);
    w.match.back('bo');
    const again = w.sent.filter((m) => m.id === 'bo').at(-1);
    if (w.sent.length < 5 || !['found', 'accepted'].includes(again.type) || again.endsAt !== 11000) return false;
    w.yes('tomas', 'ines', 'kofi');
    if (!full(w)) return false;
    w.match.drop('bo');
    w.match.back('bo');
    return w.sent.filter((m) => m.id === 'bo').at(-1).type === 'started';
  }),
  check('A dropped seat is held for a minute, counted from the latest drop', (make) => {
    const w = make();
    w.yes('bo');
    w.match.drop('bo');
    w.yes('tomas', 'ines', 'kofi');
    w.match.drop('ines');
    w.pass(59000);
    if (w.released.length) return false;
    w.match.back('ines');
    w.match.drop('kofi');
    w.pass(1001);
    if (w.released.join() !== 'bo') return false;
    w.pass(29000);
    w.match.back('kofi');
    w.match.drop('kofi');
    w.pass(31000);
    w.pass(28999);
    if (w.released.join() !== 'bo') return false;
    w.pass(2);
    if (w.released.join() !== 'bo,kofi') return false;
    const before = w.sent.length;
    w.match.back('bo');
    return !w.sent.slice(before).some((m) => m.type === 'started');
  }),
];
