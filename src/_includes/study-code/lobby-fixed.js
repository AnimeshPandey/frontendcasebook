// This runs on the server, once, when four players have been found.
// env.players are their ids. env.now() is the time in ms, env.later(fn, ms) waits.
// env.send(id, message), env.start(ids), env.requeue(id) puts a player back in
// the queue, and env.release(id) gives their seat to someone else.
// Messages: { type: 'found', endsAt } offers the match, { type: 'started' } means
// it is on, { type: 'off' } that it fell through, { type: 'released' } seat gone.
function createMatch(env) {
  const endsAt = env.now() + 10000;
  const accepted = new Set();
  const dropped = new Map();
  const released = new Set();
  let state = 'open';

  // Send when it ends, so every screen counts down to the same moment.
  const offer = (id) => env.send(id, { type: 'found', endsAt, now: env.now(), accepted: accepted.has(id) });
  const hold = (id) => {
    const drop = dropped.get(id);
    env.later(() => {
      if (dropped.get(id) !== drop) return;
      released.add(id);
      env.release(id);
    }, 60000);
  };
  const cancel = (keeps) => {
    state = 'off';
    for (const id of env.players) {
      env.send(id, { type: 'off' });
      if (keeps(id) && !dropped.has(id)) env.requeue(id);
    }
  };

  for (const id of env.players) offer(id);
  env.later(() => {
    if (state === 'open') cancel((id) => accepted.has(id));
  }, 10000);

  return {
    accept(id) {
      if (state !== 'open' || env.now() > endsAt || !env.players.includes(id)) return;
      accepted.add(id);
      if (accepted.size < env.players.length) return;
      state = 'started';
      env.start([...env.players]);
      for (const gone of dropped.keys()) hold(gone);
    },
    decline(id) {
      if (state === 'open' && env.now() <= endsAt && env.players.includes(id)) cancel((other) => other !== id);
    },
    drop(id) {
      if (!env.players.includes(id)) return;
      dropped.set(id, {});
      if (state === 'started') hold(id);
    },
    back(id) {
      if (!env.players.includes(id)) return;
      dropped.delete(id);
      if (state === 'off') env.send(id, { type: 'off' });
      if (state === 'open') offer(id);
      if (released.has(id)) env.send(id, { type: 'released' });
      else if (state === 'started') env.send(id, { type: 'started' });
    },
  };
}
