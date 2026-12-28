// This runs on the server, once, when four players have been found.
// env.players are their ids. env.now() is the time in ms, env.later(fn, ms) waits.
// env.send(id, message), env.start(ids), env.requeue(id) puts a player back in
// the queue, and env.release(id) gives their seat to someone else.
function createMatch(env) {
  const endsAt = env.now() + 10000;
  const accepted = new Set();
  const dropped = new Map();
  let state = 'open';

  // Send when it ends, so every screen counts down to the same moment.
  const offer = (id) => env.send(id, { type: 'found', endsAt });
  const hold = (id) => {
    const drop = dropped.get(id);
    env.later(() => {
      if (dropped.get(id) === drop) env.release(id);
    }, 60000);
  };
  const cancel = (keeps) => {
    state = 'off';
    for (const id of env.players) if (keeps(id)) env.requeue(id);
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
      if (state === 'open' && env.players.includes(id)) cancel((other) => other !== id);
    },
    drop(id) {
      dropped.set(id, {});
      if (state === 'started') hold(id);
    },
    back(id) {
      dropped.delete(id);
      if (state === 'open') offer(id);
      if (state === 'started') env.send(id, { type: 'started' });
    },
  };
}
